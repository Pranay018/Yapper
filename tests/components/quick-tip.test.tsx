import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PracticeApp } from "@/components/practice/PracticeApp";
import {
  QUICK_TIP_FOOTER,
  QUICK_TIP_STEPS,
  QuickTipCard,
  QuickTipDisclosure,
} from "@/components/practice/QuickTipCard";
import { HideDuringSession, SessionActivityProvider } from "@/components/practice/SessionActivity";
import type { Category } from "@/types";

describe("QuickTipCard", () => {
  it("renders the title and every step, in order", () => {
    render(<QuickTipCard />);
    const aside = screen.getByRole("complementary", { name: "Quick tip" });
    expect(within(aside).getByRole("heading", { name: /quick tip: how to practice/i })).toBeInTheDocument();
    const items = within(aside).getAllByRole("listitem");
    expect(items).toHaveLength(QUICK_TIP_STEPS.length);
    items.forEach((item, i) => expect(item).toHaveTextContent(QUICK_TIP_STEPS[i]));
    expect(within(aside).getByText(QUICK_TIP_FOOTER)).toBeInTheDocument();
  });
});

describe("QuickTipDisclosure", () => {
  it("starts collapsed and opens on click", async () => {
    const { container } = render(<QuickTipDisclosure />);
    const details = container.querySelector("details")!;
    expect(details.open).toBe(false);
    await userEvent.click(screen.getByText("Quick Tip"));
    expect(details.open).toBe(true);
    expect(screen.getAllByRole("listitem")).toHaveLength(QUICK_TIP_STEPS.length);
  });
});

describe("HideDuringSession", () => {
  const categories: Category[] = [
    { id: "alpha", label: "Alpha", quickFire: ["A1", "A2"], deepResearch: ["AD1", "AD2"] },
  ];

  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  it("hides the tip while a session is open and brings it back after", async () => {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime, delay: null });
    render(
      <SessionActivityProvider>
        <PracticeApp categories={categories} />
        <HideDuringSession>
          <QuickTipCard />
        </HideDuringSession>
      </SessionActivityProvider>,
    );
    const tip = () => screen.queryByText(QUICK_TIP_FOOTER);
    expect(tip()).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^spin$/i }));
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });
    await user.click(screen.getByRole("button", { name: /start speaking/i }));
    expect(tip()).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /reset|end/i }));
    // Ending may ask for confirmation only after real progress; none here.
    expect(tip()).toBeInTheDocument();
  });
});
