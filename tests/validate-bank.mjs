import assert from "node:assert/strict";
import { QUESTION_BANK, SUBJECT_INFO, getQuestions } from "../question-bank.js";

const expectedUnits = {
  science: new Set(["IV", "V", "VI", "VII-1"]),
  social: new Set(["IX", "X", "XI"])
};

const expectedCounts = {
  science: { IV: 5, V: 5, VI: 5, "VII-1": 5 },
  social: { IX: 7, X: 7, XI: 6 }
};

for (const subject of Object.keys(expectedUnits)) {
  assert.ok(SUBJECT_INFO[subject], `missing subject metadata: ${subject}`);

  for (const level of [1, 2, 3]) {
    const pool = QUESTION_BANK[subject][level];
    assert.ok(Array.isArray(pool), `missing pool: ${subject}/${level}`);

    for (const item of pool) {
      assert.ok(expectedUnits[subject].has(item.unit), `out-of-range unit ${item.unit}`);
      assert.ok(item.topic && item.kind && item.question && item.answer && item.explanation);
      assert.equal(item.wrong.length, 3, "each question needs three distractors");
      assert.equal(new Set([item.answer, ...item.wrong]).size, 4, "answer choices must be unique");
    }

    for (let attempt = 0; attempt < 500; attempt += 1) {
      const questions = getQuestions(subject, level);
      assert.equal(questions.length, 20, "each stage must contain 20 questions");
      assert.equal(new Set(questions.map((item) => item.topic)).size, 20, "topic labels must not repeat in a stage");

      const units = Object.fromEntries([...expectedUnits[subject]].map((unit) => [unit, 0]));
      for (const item of questions) {
        units[item.unit] += 1;
        assert.equal(item.choices.length, 4);
        assert.equal(new Set(item.choices).size, 4);
        assert.equal(item.choices.filter((choice) => choice === item.answer).length, 1);
        assert.ok(item.unitLabel, "unit label must be visible in the quiz");
      }
      assert.deepEqual(units, expectedCounts[subject]);
    }

    console.log(`PASS ${subject} LEVEL ${level}: ${pool.length} candidates; 500 generated stages validated`);
  }
}
