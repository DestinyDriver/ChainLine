import { describe, expect, it } from "vitest";
import {
  coveredLength,
  formatChainage,
  intersectRanges,
  mergeRanges,
  parseChainage,
  subtractRanges,
} from "../src/lib/domain/chainage";

const r = (a, b) => ({ from: parseChainage(a), to: parseChainage(b) });

describe("parse / format", () => {
  it("parses km+m", () => {
    expect(parseChainage("12+300")).toBe(12300);
    expect(parseChainage(" 0+000 ")).toBe(0);
    expect(parseChainage("10+5")).toBe(10005);
  });
  it("rejects bad input", () => {
    expect(parseChainage("12.3")).toBeNull();
    expect(parseChainage("abc")).toBeNull();
    expect(parseChainage("")).toBeNull();
  });
  it("formats with zero padding", () => {
    expect(formatChainage(12300)).toBe("12+300");
    expect(formatChainage(10005)).toBe("10+005");
    expect(formatChainage(0)).toBe("0+000");
  });
});

describe("overlaps are counted once", () => {
  it("merges overlapping and touching ranges", () => {
    expect(mergeRanges([r("10+400", "11+000"), r("10+000", "10+500"), r("11+000", "11+200")])).toEqual([
      r("10+000", "11+200"),
    ]);
  });
  it("keeps separate ranges separate", () => {
    expect(mergeRanges([r("10+700", "11+000"), r("10+000", "10+500")])).toEqual([
      r("10+000", "10+500"),
      r("10+700", "11+000"),
    ]);
  });
  it("covered length counts overlap once", () => {
    expect(coveredLength([r("10+000", "10+500"), r("10+300", "10+800")])).toBe(800);
    expect(coveredLength([r("10+000", "10+500"), r("10+000", "10+500")])).toBe(500);
  });
});

describe("gaps", () => {
  it("finds the gap between two approved stretches (panel scenario)", () => {
    const gaps = subtractRanges(r("10+000", "11+000"), [r("10+000", "10+500"), r("10+700", "11+000")]);
    expect(gaps).toEqual([r("10+500", "10+700")]);
  });
  it("finds gaps at both ends", () => {
    expect(subtractRanges(r("10+000", "11+000"), [r("10+200", "10+800")])).toEqual([
      r("10+000", "10+200"),
      r("10+800", "11+000"),
    ]);
  });
  it("returns nothing when fully covered by overlapping pieces", () => {
    expect(subtractRanges(r("10+000", "11+000"), [r("9+000", "10+600"), r("10+500", "12+000")])).toEqual([]);
  });
  it("returns whole range when nothing covers it", () => {
    expect(subtractRanges(r("10+000", "11+000"), [r("12+000", "13+000")])).toEqual([r("10+000", "11+000")]);
  });
  it("intersects ranges", () => {
    expect(intersectRanges(r("10+000", "11+000"), [r("9+500", "10+200"), r("10+900", "12+000")])).toEqual([
      r("10+000", "10+200"),
      r("10+900", "11+000"),
    ]);
  });
});
