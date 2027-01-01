import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const catalog = JSON.parse(readFileSync(new URL("./roadmap.json", import.meta.url), "utf8"));
const { jobs, activities } = catalog;
const periods = ["1학기", "여름방학", "2학기", "겨울방학"];
const grades = [1, 2, 3];

function nonempty(value, label) {
  assert.ok(typeof value === "string" && value.trim(), label);
}

function distinct(values, label) {
  assert.ok(Array.isArray(values) && values.length > 0, label + " 목록이 비었습니다.");
  assert.equal(new Set(values).size, values.length, label + " 값이 중복됩니다.");
}

test("두 직무와 목표, 활동을 고유한 ID로 구분한다", () => {
  assert.ok(["draft", "reviewed"].includes(catalog.reviewStatus));
  assert.deepEqual(jobs.map(job => job.id).sort(), ["backend", "frontend"]);
  distinct(jobs.flatMap(job => job.goals.map(goal => goal.id)), "목표 ID");
  distinct(activities.map(card => card.id), "활동 ID");
  for (const job of jobs) {
    nonempty(job.name, job.id);
    assert.ok(job.goals.length, job.id + "에 목표가 없습니다.");
    for (const goal of job.goals) {
      for (const key of ["id", "name", "skillId"]) nonempty(goal[key], job.id + " 목표 " + key);
    }
  }
});

test("모든 활동에 해당 직무의 목표, 추천 이유와 출처가 있고 프로젝트에는 완료 기준이 있다", () => {
  for (const card of activities) {
    const label = card.id + " " + card.name;
    for (const key of ["id", "name", "description", "reason", "sourceUrl"]) {
      nonempty(card[key], label + " " + key);
    }
    const job = jobs.find(item => item.id === card.jobId);
    assert.ok(job, label + " 직무 오류");
    distinct(card.goalIds, label + " 목표");
    for (const id of card.goalIds) {
      assert.ok(job.goals.some(goal => goal.id === id), label + "의 목표 오류 " + id);
    }
    assert.equal(new URL(card.sourceUrl).protocol, "https:", label + " 출처 오류");
    assert.ok(["공부", "프로젝트", "대회", "외부활동"].includes(card.type), label + " 유형 오류");
    if (card.type === "프로젝트") nonempty(card.completionCriteria, label + " 완료 기준");
  }
});

test("학년과 구간이 유효하고 같은 직무·학년·구간에서 순위가 겹치지 않는다", () => {
  const seen = new Set();
  for (const card of activities) {
    distinct(card.grades, card.id + " 학년");
    assert.ok(periods.includes(card.period), card.id + " 구간 오류");
    assert.ok(Number.isInteger(card.priority) && card.priority > 0, card.id + " 순위 오류");
    for (const grade of card.grades) {
      assert.ok(grades.includes(grade), card.id + " 학년 오류");
      const key = [card.jobId, grade, card.period, card.priority].join("/");
      assert.ok(!seen.has(key), card.id + " 순위 중복 " + key);
      seen.add(key);
    }
  }
});

// 배치 알고리즘과 별개로 각 시작 시점에서 고를 수 있는 자료가 있는지 확인한다.
const calendar = grades.flatMap(grade => periods.map(period => ({ grade, period })));
for (const job of jobs) {
  for (let start = 0; start < calendar.length; start += 2) {
    const { grade, period } = calendar[start];
    test(job.name + " " + grade + "학년 " + period + "부터 모든 목표에 활동 후보가 있다", () => {
      const window = calendar.slice(start, start + 4);
      const available = activities.filter(card =>
        card.jobId === job.id && window.some(slot =>
          card.period === slot.period && card.grades.includes(slot.grade)
        )
      );
      for (const goal of job.goals) {
        assert.ok(available.some(card => card.goalIds.includes(goal.id)), goal.name + " 후보 없음");
      }
    });
  }
}
