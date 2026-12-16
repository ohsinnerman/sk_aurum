import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockMatchMedia } from "@/test/match-media";
import { useReducedMotion } from "./useReducedMotion";
import { useMediaQuery } from "./useMediaQuery";
import { useFinePointer } from "./useFinePointer";
import { isLowPower, useLowPower } from "./useLowPower";

describe("useReducedMotion", () => {
  it("is false by default and follows the media query live", () => {
    const mm = mockMatchMedia({ "prefers-reduced-motion": false });
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);
    act(() => mm.set("prefers-reduced-motion", true));
    expect(result.current).toBe(true);
    act(() => mm.set("prefers-reduced-motion", false));
    expect(result.current).toBe(false);
  });
});

describe("useMediaQuery", () => {
  it("reads the initial match and updates", () => {
    const mm = mockMatchMedia({ "min-width: 1024px": true });
    const { result } = renderHook(() => useMediaQuery("(min-width: 1024px)"));
    expect(result.current).toBe(true);
    act(() => mm.set("min-width: 1024px", false));
    expect(result.current).toBe(false);
  });
});

describe("useFinePointer", () => {
  it("is true only when hover and fine pointer match", () => {
    mockMatchMedia({ "hover: hover": true });
    expect(renderHook(() => useFinePointer()).result.current).toBe(true);
    mockMatchMedia({});
    expect(renderHook(() => useFinePointer()).result.current).toBe(false);
  });
});

describe("useLowPower", () => {
  it("flags 4 or fewer cores", () => {
    expect(isLowPower({ hardwareConcurrency: 4 } as Navigator)).toBe(true);
    expect(isLowPower({ hardwareConcurrency: 8 } as Navigator)).toBe(false);
  });
  it("flags saveData", () => {
    const nav = { hardwareConcurrency: 8, connection: { saveData: true } } as unknown as Navigator;
    expect(isLowPower(nav)).toBe(true);
  });
  it("hook returns a boolean in jsdom", () => {
    const { result } = renderHook(() => useLowPower());
    expect(typeof result.current).toBe("boolean");
  });
});
