import { describe, it, expect, beforeEach } from 'vitest'

import {
  createPassageSeed,
  treesAtEntrance,
  affectedSegments,
  serviceableByEntrance,
  claimQuota,
  recordInspection,
  recordApproval,
  recordSegmentWalk,
  canCloseTree,
  visualOnlyTrees,
  buildPassageReport,
} from '../../public/desk/passage-core.js'

const DATE = '2026-12-08'

describe('保护围栏通行图', () => {
  let state
  beforeEach(() => {
    state = createPassageSeed(DATE)
  })

  it('按实际入口顺序排列可办理树位', () => {
    expect(serviceableByEntrance(state, DATE).map((g) => g.entrance.name)).toEqual([
      '东口',
      '北口',
    ])
    expect(treesAtEntrance(state, 'east', DATE).map((t) => t.tree.label)).toEqual([
      '17号树',
      '19号树',
      '20号树',
    ])
    // 封闭入口不提供任何可办理树位
    expect(treesAtEntrance(state, 'west', DATE)).toHaveLength(0)
  })

  it('列出受影响的巡查路段与绕行/受阻树位', () => {
    const affected = affectedSegments(state, DATE)
    expect(affected).toHaveLength(1)
    expect(affected[0].segment.name).toBe('西口内环段')
    expect(affected[0].plannedEntranceStatus).toBe('封闭')
    expect(affected[0].detourTrees.map((d) => `${d.tree.label}从${d.entrance.name}`)).toEqual([
      '17号树从东口',
    ])
    expect(affected[0].blockedTrees.map((t) => t.label)).toEqual(['16号树', '18号树'])
  })

  it('封闭入口不能领名额，也不能做近查', () => {
    const claim = claimQuota(state, {
      treeCode: 'TREE-017',
      entranceId: 'west',
      deviceId: 'phone-old',
      shift: '旧班',
      date: DATE,
    })
    expect(claim.ok).toBe(false)

    const near = recordInspection(state, {
      treeCode: 'TREE-017',
      mode: '近查',
      entranceId: 'west',
      deviceId: 'phone-old',
      shift: '旧班',
      arrived: true,
      date: DATE,
    })
    expect(near.ok).toBe(false)
  })

  it('旧班已有目检不算实到，也不能靠目检关单', () => {
    const visualOnly = visualOnlyTrees(state, DATE).map((t) => t.label)
    expect(visualOnly).toContain('17号树')
    expect(canCloseTree(state, 'TREE-017', DATE)).toBe(false)

    const record = state.inspections.find(
      (r) => r.treeCode === 'TREE-017' && r.mode === '目检',
    )
    expect(record.arrived).toBe(false)
    expect(record.insideFence).toBe(false)
    expect(record.enteredClosedArea).toBe(false)
  })

  it('目检不能写成实到或进入封闭区', () => {
    const rejected = recordInspection(state, {
      treeCode: 'TREE-017',
      mode: '目检',
      entranceId: 'west',
      deviceId: 'phone-old',
      shift: '旧班',
      arrived: true,
      date: DATE,
    })
    expect(rejected.ok).toBe(false)
    expect(rejected.message).toContain('不能写成实到')
  })

  it('两部手机各领一次近查名额，互不占用', () => {
    const first = claimQuota(state, {
      treeCode: 'TREE-017',
      entranceId: 'east',
      deviceId: 'phone-east',
      shift: '东口班',
      date: DATE,
    })
    expect(first.ok).toBe(true)

    const sameDevice = claimQuota(first.state, {
      treeCode: 'TREE-019',
      entranceId: 'east',
      deviceId: 'phone-east',
      shift: '东口班',
      date: DATE,
    })
    expect(sameDevice.ok).toBe(false)

    const otherDevice = claimQuota(first.state, {
      treeCode: 'TREE-019',
      entranceId: 'east',
      deviceId: 'phone-old',
      shift: '旧班',
      date: DATE,
    })
    expect(otherDevice.ok).toBe(true)
  })

  it('东口班接手近查后 17 号树才可关单', () => {
    const claim = claimQuota(state, {
      treeCode: 'TREE-017',
      entranceId: 'east',
      deviceId: 'phone-east',
      shift: '东口班',
      date: DATE,
    })
    expect(claim.ok).toBe(true)

    const near = recordInspection(claim.state, {
      treeCode: 'TREE-017',
      mode: '近查',
      entranceId: 'east',
      deviceId: 'phone-east',
      shift: '东口班',
      arrived: true,
      date: DATE,
    })
    expect(near.ok).toBe(true)
    expect(canCloseTree(near.state, 'TREE-017', DATE)).toBe(true)
  })

  it('汇总给出实到点、可关单依据、未关单原因与待补走路段', () => {
    const claim = claimQuota(state, {
      treeCode: 'TREE-017',
      entranceId: 'east',
      deviceId: 'phone-east',
      shift: '东口班',
      date: DATE,
    })
    const near = recordInspection(claim.state, {
      treeCode: 'TREE-017',
      mode: '近查',
      entranceId: 'east',
      deviceId: 'phone-east',
      shift: '东口班',
      arrived: true,
      date: DATE,
    })
    const report = buildPassageReport(near.state, DATE)
    expect(report.arrivals.map((a) => a.tree.label)).toEqual(['17号树'])
    expect(report.closingBasis[0].records[0].shift).toBe('东口班')
    expect(report.cannotClose.find((c) => c.tree.label === '16号树').blockedByClosed[0].name).toBe(
      '西口',
    )
    expect(report.segmentsNeedingWalk.map((s) => s.segment.name)).toEqual(['西口内环段'])

    const walk = recordSegmentWalk(near.state, {
      segmentId: 'SEG-W-17',
      deviceId: 'phone-old',
      shift: '旧班',
      completed: true,
      date: DATE,
    })
    expect(walk.ok).toBe(true)
    expect(
      buildPassageReport(walk.state, DATE).segmentsNeedingWalk.map((s) => s.segment.name),
    ).toEqual([])
  })

  it('养护负责人的两项认可都已登记且不重复登记', () => {
    const kinds = state.approvals.map((a) => a.kind)
    expect(kinds).toEqual(['原班改走东口', '东口班接手近查'])

    const duplicate = recordApproval(state, {
      treeCode: 'TREE-017',
      kind: '原班改走东口',
      fromShift: '旧班',
      toShift: '旧班',
      date: DATE,
    })
    expect(duplicate.ok).toBe(false)
  })
})
