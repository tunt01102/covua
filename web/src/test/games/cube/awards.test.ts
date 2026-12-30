import { beforeEach, describe, expect, it } from "vitest";

import { ALL_BADGES, createProfile } from "../../../core/progress";
import { CERTIFICATE_POINTS, FIRST_SOLVE_POINTS, SOLVE_POINTS, examReward, lessonReward, settle, solveReward } from "../../../cube/awards";
import { ALL_CUBE_BADGES, CUBE_BADGES } from "../../../cube/badges";
import { EXAMS, gradeFor, sitting } from "../../../cube/exams";
import { goalMet } from "../../../cube/lessonKit";
import { LESSON_IDS, lessonsOf } from "../../../cube/lessons";
import { apply, isSolved, parseMove, seeded, solvedCube, tokens } from "../../../cube/model";
import { averageOfFive, clock, emptyRecord, resetRecordsForTests, reviveRecord, sizeRecord, withCertificate, withSolve, type Certificate } from "../../../cube/store";
import { badgeIcon } from "../../../ui/badgeIcons";
import { Award } from "lucide-react";

const TODAY = "2026-12-30T00:00:00.000Z";
const fresh = () => createProfile("p1", "Na");
const cert = (exam: string, grade: Certificate["grade"], ms = 60_000): Certificate => ({ exam, grade, ms, date: TODAY, name: "Na" });

beforeEach(() => resetRecordsForTests());

describe("the cube's records", () => {
  it("keeps the best time and the latest times of solves without hints only", () => {
    let record = emptyRecord();
    record = withSolve(record, 3, 90_000, 0);
    record = withSolve(record, 3, 50_000, 2);
    record = withSolve(record, 3, 70_000, 0);
    expect(sizeRecord(record, 3)).toEqual({ solves: 3, clean: 2, best: 70_000, recent: [90_000, 70_000] });
    expect(sizeRecord(record, 2).solves).toBe(0);
    expect(averageOfFive(sizeRecord(record, 3))).toBeNull();
    for (const ms of [60_000, 60_000, 60_000]) record = withSolve(record, 3, ms, 0);
    expect(averageOfFive(sizeRecord(record, 3))).toBe((90_000 + 70_000 + 180_000) / 5);
    for (let i = 0; i < 20; i += 1) record = withSolve(record, 3, 61_000, 0);
    expect(sizeRecord(record, 3).recent.length).toBe(12);
  });

  it("keeps a certificate only when it is better than the one held", () => {
    let record = withCertificate(emptyRecord(), cert("three", "silver", 500_000));
    record = withCertificate(record, cert("three", "bronze", 900_000));
    expect(record.certificates.three.grade).toBe("silver");
    record = withCertificate(record, cert("three", "silver", 400_000));
    expect(record.certificates.three.ms).toBe(400_000);
    record = withCertificate(record, cert("three", "gold", 250_000));
    record = withCertificate(record, null);
    expect(record.certificates.three.grade).toBe("gold");
    expect(record.attempts).toBe(5);
  });

  it("survives whatever storage hands back", () => {
    expect(reviveRecord(null)).toEqual(emptyRecord());
    expect(reviveRecord({ sizes: { 3: { solves: "x", best: -4, recent: "no" }, 9: { solves: 3 } }, certificates: { two: { grade: "platinum" }, three: { grade: "gold", ms: 5 } }, attempts: -2 })).toEqual({
      sizes: { 3: { solves: 0, clean: 0, best: null, recent: [] } },
      certificates: { three: { exam: "three", grade: "gold", ms: 5, date: "", name: "" } },
      attempts: 0,
    });
    expect(clock(67_400)).toBe("1:07.4");
    expect(clock(5_000)).toBe("0:05.0");
    expect(clock(725_000)).toBe("12:05");
  });
});

describe("the cube's rewards", () => {
  it("names every badge once, with an icon the trophy room can draw", () => {
    expect(new Set(ALL_CUBE_BADGES.map((badge) => badge.id)).size).toBe(ALL_CUBE_BADGES.length);
    expect(ALL_CUBE_BADGES.length).toBeGreaterThanOrEqual(30);
    for (const badge of ALL_CUBE_BADGES) {
      expect(badge.icon === "Award" || badgeIcon(badge.icon) !== Award, badge.id).toBe(true);
      expect(badge.title.vi && badge.title.en && badge.how.vi && badge.how.en, badge.id).toBeTruthy();
    }
    // The shared record book knows the school's four badges by the same ids.
    expect(ALL_BADGES.filter((badge) => badge.group === "school").map((badge) => badge.id)).toEqual(["school-first", "school-half", "school-all", "school-stars"]);
  });

  it("rewards a lesson once per star gained, and a level when its last lesson is done", () => {
    const first = lessonReward(fresh(), emptyRecord(), "pieces", 2, TODAY);
    expect(first.points).toBe(6);
    expect(first.badges.map((badge) => badge.id)).toEqual(["school-first"]);
    expect(lessonReward(first.profile, emptyRecord(), "pieces", 2, TODAY).points).toBe(0);
    expect(lessonReward(first.profile, emptyRecord(), "pieces", 3, TODAY).points).toBe(3);

    let profile = fresh();
    const meet = lessonsOf("meet");
    let last: string[] = [];
    for (const lesson of meet) {
      const reward = lessonReward(profile, emptyRecord(), lesson.id, 3, TODAY);
      profile = reward.profile;
      last = reward.badges.map((badge) => badge.id);
    }
    expect(last).toContain("level-meet");
    expect(profile.badges["level-two"]).toBeUndefined();
    for (const id of LESSON_IDS) profile = lessonReward(profile, emptyRecord(), id, 3, TODAY).profile;
    for (const id of ["school-all", "school-stars", "level-two", "level-three", "level-four", "level-advanced"]) expect(profile.badges[id], id).toBe(TODAY);
  });

  it("rewards solves: more for the first of a size and for doing without hints, and badges for speed", () => {
    const helped = solveReward(fresh(), emptyRecord(), 3, 400_000, 3, TODAY);
    expect(helped.reward.points).toBe(SOLVE_POINTS[3] / 2 + FIRST_SOLVE_POINTS);
    expect(helped.reward.badges.map((badge) => badge.id)).toEqual(["solve-3"]);
    const alone = solveReward(helped.reward.profile, helped.record, 3, 110_000, 0, TODAY);
    expect(alone.reward.points).toBe(SOLVE_POINTS[3]);
    expect(alone.reward.badges.map((badge) => badge.id)).toEqual(["clean-3", "fast-3-300", "fast-3-120"]);
    // A fast time with hints sets no record and earns no speed badge.
    const cheat = solveReward(fresh(), emptyRecord(), 2, 5_000, 1, TODAY);
    expect(cheat.reward.badges.map((badge) => badge.id)).toEqual(["solve-2"]);
    expect(sizeRecord(cheat.record, 2).best).toBeNull();
  });

  it("rewards certificates, and a better grade only by the difference", () => {
    const bronze = examReward(fresh(), emptyRecord(), cert("two", "bronze"), TODAY);
    expect(bronze.reward.points).toBe(CERTIFICATE_POINTS.bronze);
    expect(bronze.reward.badges.map((badge) => badge.id)).toEqual(["cert-two"]);
    const gold = examReward(bronze.reward.profile, bronze.record, cert("two", "gold"), TODAY);
    expect(gold.reward.points).toBe(CERTIFICATE_POINTS.gold - CERTIFICATE_POINTS.bronze);
    expect(gold.reward.badges.map((badge) => badge.id)).toEqual(["cert-gold"]);
    expect(examReward(gold.reward.profile, gold.record, cert("two", "silver"), TODAY).reward.points).toBe(0);
    const failed = examReward(fresh(), emptyRecord(), null, TODAY);
    expect(failed.reward.points).toBe(0);
    expect(failed.record.attempts).toBe(1);

    let record = emptyRecord();
    for (const exam of EXAMS) record = withCertificate(record, cert(exam.id, "bronze"));
    expect(settle(fresh(), record, TODAY).badges.map((badge) => badge.id)).toContain("cert-all");
    expect(CUBE_BADGES.find((badge) => badge.id === "cert-all")!.earned(fresh(), withCertificate(emptyRecord(), cert("two", "gold")))).toBe(false);
  });
});

describe("the examinations", () => {
  it("ask only for turns the cube has, and every task can be done within its limit", () => {
    expect(EXAMS.map((exam) => exam.id)).toEqual(["novice", "two", "three", "four", "master", "five", "megaminx", "expert"]);
    for (const exam of EXAMS) {
      expect(exam.seconds.gold < exam.seconds.silver && exam.seconds.silver < exam.seconds.bronze, exam.id).toBe(true);
      exam.tasks.forEach((task, index) => {
        const where = `${exam.id} task ${index + 1}`;
        if (task.kind === "solve") throw new Error(`${where}: the solve comes last, by itself`);
        for (const move of [...tokens(task.setup), ...tokens(task.alg)]) expect(parseMove(exam.size, move), `${where}: ${move}`).not.toBeNull();
        if (task.kind !== "case") return;
        const start = apply(solvedCube(exam.size), task.setup);
        const end = apply(start, task.alg);
        expect(goalMet(task.goal, start, end), `${where}: done before it starts`).toBe(false);
        expect(goalMet(task.goal, end, end), `${where}: its own way does not reach the goal`).toBe(true);
        expect(tokens(task.alg).filter((move) => !"xyz".includes(move[0])).length, where).toBeLessThanOrEqual(task.within);
      });
    }
  });

  it("mix a fresh cube for each sitting, the same for the same seed", () => {
    for (const exam of EXAMS) {
      const one = sitting(exam, seeded(4));
      const again = sitting(exam, seeded(4));
      const other = sitting(exam, seeded(5));
      expect(one).toEqual(again);
      expect(isSolved(apply(solvedCube(exam.size), one.mix)), exam.id).toBe(false);
      expect(one.tasks.length).toBe(exam.draw ?? exam.tasks.length);
      expect(new Set(one.tasks).size).toBe(one.tasks.length);
      if (exam.id !== "novice") expect(other.mix).not.toBe(one.mix);
    }
  });

  it("grade by the time of the solve", () => {
    const three = EXAMS.find((exam) => exam.id === "three")!;
    expect(gradeFor(three, 299_000)).toBe("gold");
    expect(gradeFor(three, 300_001)).toBe("silver");
    expect(gradeFor(three, 1_199_000)).toBe("bronze");
    expect(gradeFor(three, 1_200_001)).toBeNull();
  });
});
