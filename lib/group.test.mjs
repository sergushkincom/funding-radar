import assert from "node:assert/strict"
import { test } from "node:test"

import { groupOf } from "./group.ts"

test("an open role decides between Apply and a role with a catch", () => {
  assert.equal(groupOf({ fit: "A", openRoles: 1, researched: true }), "apply")
  assert.equal(groupOf({ fit: "C", openRoles: 2, researched: true }), "check")
})

test("a role that opened after the research counts", () => {
  assert.equal(groupOf({ fit: "A", openRoles: 1, researched: false }), "apply")
  assert.equal(groupOf({ fit: "B-warm", openRoles: 1, researched: false }), "check")
})

test("a researched role that has closed is a warm intro, not Apply", () => {
  assert.equal(groupOf({ fit: "A", openRoles: 0, researched: true }), "warm")
  assert.equal(groupOf({ fit: "C", openRoles: 0, researched: true }), "warm")
})

test("no role, then or now", () => {
  assert.equal(groupOf({ fit: "B-warm", openRoles: 0, researched: false }), "warm")
  assert.equal(groupOf({ fit: "C", openRoles: 0, researched: false }), "watch")
})
