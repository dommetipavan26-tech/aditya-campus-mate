import { render } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import { LiveUpdatesBanner } from "./DesignPrimitives";

const { mockUseApp } = vi.hoisted(() => ({ mockUseApp: vi.fn() }));

vi.mock("../state/appStore", () => ({
  useApp: () => mockUseApp(),
}));

interface BannerCtx {
  settings: { liveUpdates: boolean };
  snapshot: { courses: unknown[]; exams: unknown[] };
  pushScreen: ReturnType<typeof vi.fn>;
}

function ctx(overrides: Partial<BannerCtx> = {}): BannerCtx {
  return {
    settings: { liveUpdates: true },
    snapshot: { courses: [], exams: [] },
    pushScreen: vi.fn(),
    ...overrides,
  };
}

describe("LiveUpdatesBanner", () => {
  test("hides when live updates are disabled", () => {
    mockUseApp.mockReturnValue(ctx({ settings: { liveUpdates: false } }));
    const { container } = render(<LiveUpdatesBanner />);
    expect(container.firstChild).toBeNull();
  });

  test("renders nothing when there are no courses and no exams", () => {
    mockUseApp.mockReturnValue(ctx());
    const { container } = render(<LiveUpdatesBanner />);
    expect(container.firstChild).toBeNull();
    expect(container.textContent).not.toContain("undefined");
  });

  test("shows course and room without leaking 'undefined'", () => {
    mockUseApp.mockReturnValue(
      ctx({ snapshot: { courses: [{ abbr: "TOC", room: "BG-204" }], exams: [] } })
    );
    const { container } = render(<LiveUpdatesBanner />);
    const text = container.textContent ?? "";
    expect(text).toContain("TOC");
    expect(text).toContain("BG-204");
    expect(text).toContain("Class schedule active");
    expect(text).not.toContain("undefined");
  });

  test("falls back to Room TBA for courses without a room", () => {
    mockUseApp.mockReturnValue(
      ctx({ snapshot: { courses: [{ abbr: "JP", room: "" }], exams: [] } })
    );
    const { container } = render(<LiveUpdatesBanner />);
    expect(container.textContent).toContain("Room TBA");
    expect(container.textContent).not.toContain("undefined");
  });

  test("shows the next dated exam instead of the schedule line", () => {
    mockUseApp.mockReturnValue(
      ctx({
        snapshot: {
          courses: [{ abbr: "JP", room: "Lab-1" }],
          exams: [{ examType: "IE-I", code: "2501CS11", date: "2027-01-27" }],
        },
      })
    );
    const { container } = render(<LiveUpdatesBanner />);
    expect(container.textContent).toContain("IE-I 2501CS11 on 2027-01-27");
    expect(container.textContent).not.toContain("Class schedule active");
  });
});
