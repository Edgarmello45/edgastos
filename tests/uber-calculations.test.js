import test from "node:test";
import assert from "node:assert/strict";
import { calculateDurationMinutes, calculateExpenseTotal, calculateNet } from "../js/modules/uber-calculations.js";

test("calcula duração com segundos mesmo quando o relógio mostra o mesmo minuto", () => {
  assert.ok(Math.abs(calculateDurationMinutes("17:19", "17:19", 100000, 130000) - 0.5) < 1e-9);
});

test("calcula jornada que atravessa a meia-noite", () => {
  assert.equal(calculateDurationMinutes("23:50", "00:20"), 30);
});

test("não inventa duração quando horários iguais não têm timestamps", () => {
  assert.equal(calculateDurationMinutes("17:19", "17:19"), 0);
});

test("soma gastos válidos e ignora valores inválidos", () => {
  assert.equal(calculateExpenseTotal([{ amount: 30 }, { amount: "12.50" }, { amount: -2 }, { amount: "x" }]), 42.5);
});

test("calcula resultado líquido após despesas", () => {
  assert.equal(calculateNet(200, [{ amount: 30 }, { amount: 20 }]), 150);
});
