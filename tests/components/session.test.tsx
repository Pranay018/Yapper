import { act, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PracticeApp } from "@/components/practice/PracticeApp";
import { SessionOverlay, type SessionOverlayProps } from "@/components/practice/SessionOverlay";
import { PREFERENCES_KEY } from "@/lib/preferences";
import type { SessionState } from "@/lib/session";
import type { Category } from "@/types";

const MIN = 60_000;
const NOW = 5_000_000;

function overlay(session: Partial<SessionState>, extra: Partial<SessionOverlayProps> = {}) {
  const handlers = {
    onPause: vi.fn(),
    onResume: vi.fn(),
    onReset: vi.fn(),
    onSkipResearch: vi.fn(),
    onStartSpeaking: vi.fn(),
    onEnd: vi.fn(),
    onNewTopic: vi.fn(),
  };
  const full: SessionState = {
    phase: "speaking",
    topic: "Bridges",
    durationMs: 2 * MIN,
    remainingMs: 2 * MIN,
    endsAt: NOW + 2 * MIN,
    ...session,
  };
  const utils = render(<SessionOverlay session={full} speakingMinutes={2} {...handlers} {...extra} />);
  return { ...handlers, ...utils };
}

describe("SessionOverlay: speaking timer", () => {
  it("is a modal dialog titled with the topic", () => {
    overlay({});
    const dialog = screen.getByRole("dialog", { name: "Bridges" });
    expect(within(dialog).getByRole("timer")).toBeInTheDocument();
    expect(within(dialog).getByText("Speak!")).toBeInTheDocument();
    expect(within(dialog).getByRole("list", { name: "Speech structure" })).toBeInTheDocument();
  });

  it("is not rendered outside a session", () => {
    overlay({ phase: "ready", endsAt: null });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("running: offers Pause (focused) and no Reset", () => {
    const { onPause } = overlay({});
    const pause = screen.getByRole("button", { name: "Pause" });
    expect(pause).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Reset" })).not.toBeInTheDocument();
    fireEvent.click(pause);
    expect(onPause).toHaveBeenCalled();
  });

  it("paused: offers Resume and Reset", () => {
    const { onResume, onReset } = overlay({ endsAt: null, remainingMs: 70_000 });
    expect(screen.getByText("Paused", { selector: "p" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume" }));
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    expect(onResume).toHaveBeenCalled();
    expect(onReset).toHaveBeenCalled();
  });

  it("Escape pauses instead of closing", () => {
    const { onPause, onEnd } = overlay({});
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onPause).toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("End session asks for confirmation once there is progress", () => {
    const { onEnd, onPause } = overlay({ remainingMs: 90_000 });
    fireEvent.click(screen.getByRole("button", { name: /end session/i }));
    expect(onPause).toHaveBeenCalled(); // timer stops while deciding
    expect(onEnd).not.toHaveBeenCalled();
    expect(screen.getByText(/end this session\?/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "End session" }));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("Keep going cancels the end and resumes a running timer", () => {
    const { onEnd, onResume } = overlay({ remainingMs: 90_000 });
    fireEvent.click(screen.getByRole("button", { name: /end session/i }));
    fireEvent.click(screen.getByRole("button", { name: "Keep going" }));
    expect(onEnd).not.toHaveBeenCalled();
    expect(onResume).toHaveBeenCalled();
  });

  it("ends immediately when no time has elapsed yet", () => {
    const { onEnd } = overlay({});
    fireEvent.click(screen.getByRole("button", { name: /end session/i }));
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("done: shows the completed state with next steps", () => {
    const { onNewTopic, onStartSpeaking, onEnd } = overlay({ phase: "done", remainingMs: 0, endsAt: null });
    expect(screen.getByText("Time's up. Nice work!")).toBeInTheDocument();
    expect(screen.getByTestId("timer-digits")).toHaveTextContent("0:00");
    fireEvent.click(screen.getByRole("button", { name: "New topic" }));
    fireEvent.click(screen.getByRole("button", { name: "Practice again" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onNewTopic).toHaveBeenCalled();
    expect(onStartSpeaking).toHaveBeenCalled();
    expect(onEnd).toHaveBeenCalled();
  });
});

describe("SessionOverlay: research timer", () => {
  it("shows the research guide and a way to finish early", () => {
    const { onSkipResearch } = overlay({ phase: "researching", durationMs: 10 * MIN, remainingMs: 10 * MIN });
    expect(screen.getByRole("region", { name: "Research guide" })).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "Speech structure" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Done researching" }));
    expect(onSkipResearch).toHaveBeenCalled();
  });

  it("after research: waits for the speaker to be ready", () => {
    const { onStartSpeaking } = overlay({ phase: "researchDone", remainingMs: 0, endsAt: null });
    expect(screen.getByText(/up next: 2 min of speaking/i)).toBeInTheDocument();
    const ready = screen.getByRole("button", { name: /i'm ready to speak/i });
    expect(ready).toHaveFocus();
    fireEvent.click(ready);
    expect(onStartSpeaking).toHaveBeenCalled();
  });
});

describe("PracticeApp (integrated)", () => {
  const categories: Category[] = [
    { id: "alpha", label: "Alpha", quickFire: ["A1", "A2", "A3"], deepResearch: ["AD1", "AD2"] },
    { id: "beta", label: "Beta", quickFire: ["B1", "B2", "B3"], deepResearch: ["BD1", "BD2"] },
  ];
  let user: ReturnType<typeof userEvent.setup>;

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime, delay: null });
  });
  afterEach(() => vi.useRealTimers());

  const spinAndLand = async () => {
    await user.click(screen.getByRole("button", { name: /^spin( again)?$/i }));
    await act(async () => {
      vi.advanceTimersByTime(3000);
    });
  };

  it("runs a full Quick Fire session: spin → speak → pause/resume → finish", async () => {
    render(<PracticeApp categories={categories} />);
    expect(screen.getByRole("button", { name: /start speaking/i })).toBeDisabled();

    await spinAndLand();
    const topic = screen.getByTestId("topic-text").textContent;
    expect(["A1", "A2", "A3"]).toContain(topic);

    await user.click(screen.getByRole("radio", { name: "1 minute" }));
    await user.click(screen.getByRole("button", { name: /start speaking/i }));
    const dialog = screen.getByRole("dialog", { name: topic! });
    expect(within(dialog).getByTestId("timer-digits")).toHaveTextContent("1:00");

    await act(async () => vi.advanceTimersByTime(20_000));
    expect(within(dialog).getByTestId("timer-digits")).toHaveTextContent("0:40");

    await user.click(within(dialog).getByRole("button", { name: "Pause" }));
    await act(async () => vi.advanceTimersByTime(30_000));
    expect(within(dialog).getByTestId("timer-digits")).toHaveTextContent("0:40");

    await user.click(within(dialog).getByRole("button", { name: "Resume" }));
    await act(async () => vi.advanceTimersByTime(41_000));
    expect(within(dialog).getByText("Time's up. Nice work!")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByTestId("topic-text")).toHaveTextContent(topic!);
  });

  it("never draws the same topic twice in a row", async () => {
    render(<PracticeApp categories={categories} />);
    let prev = "";
    for (let i = 0; i < 6; i++) {
      await spinAndLand();
      const now = screen.getByTestId("topic-text").textContent!;
      expect(now).not.toBe(prev);
      prev = now;
    }
  });

  it("runs Deep Research: research timer → ready → speaking", async () => {
    render(<PracticeApp categories={categories} />);
    await user.click(screen.getByRole("radio", { name: /deep research/i }));
    expect(screen.getByTestId("research-time-note")).toHaveTextContent("10 min");

    await spinAndLand();
    expect(["AD1", "AD2"]).toContain(screen.getByTestId("topic-text").textContent);

    await user.click(screen.getByRole("button", { name: /start research/i }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByTestId("timer-digits")).toHaveTextContent("10:00");

    await act(async () => vi.advanceTimersByTime(10 * MIN));
    expect(within(dialog).getByText(/research complete/i)).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: /i'm ready to speak/i }));
    expect(within(dialog).getByTestId("timer-digits")).toHaveTextContent("2:00");
    expect(within(dialog).getByText("Speak!")).toBeInTheDocument();
  });

  it("switching category clears the topic and remembers the choice", async () => {
    render(<PracticeApp categories={categories} />);
    await spinAndLand();
    await user.click(screen.getByRole("combobox", { name: "Topic category" }));
    await user.click(await screen.findByRole("option", { name: "Beta" }));
    expect(screen.getByText("Spin for a topic")).toBeInTheDocument();
    expect(JSON.parse(window.localStorage.getItem(PREFERENCES_KEY)!).categoryId).toBe("beta");

    await spinAndLand();
    expect(["B1", "B2", "B3"]).toContain(screen.getByTestId("topic-text").textContent);
  });

  it("disables mode and category while spinning", async () => {
    render(<PracticeApp categories={categories} />);
    await user.click(screen.getByRole("button", { name: "Spin" }));
    expect(screen.getByRole("radio", { name: /deep research/i })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Topic category" })).toBeDisabled();
    await act(async () => vi.advanceTimersByTime(3000));
    expect(screen.getByRole("radio", { name: /deep research/i })).toBeEnabled();
  });

  it("keeps keyboard focus on Spin while the reel runs", async () => {
    render(<PracticeApp categories={categories} />);
    const spinButton = screen.getByRole("button", { name: "Spin" });
    act(() => spinButton.focus());
    await user.keyboard("{Enter}");
    expect(spinButton).toHaveFocus();
    expect(spinButton).toHaveAttribute("aria-disabled", "true");
    await act(async () => vi.advanceTimersByTime(3000));
    expect(screen.getByRole("button", { name: "Spin again" })).toHaveFocus();
  });

  it("returns focus to Start when a session is closed (not to <body>)", async () => {
    render(<PracticeApp categories={categories} />);
    await spinAndLand();
    await user.click(screen.getByRole("button", { name: /start speaking/i }));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: /end session/i }));
    await act(async () => vi.advanceTimersByTime(50));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: /start speaking/i })).toHaveFocus();
  });

  it("puts focus on Spin after 'New topic' closes a finished session", async () => {
    render(<PracticeApp categories={categories} />);
    await spinAndLand();
    await user.click(screen.getByRole("radio", { name: "1 minute" }));
    await user.click(screen.getByRole("button", { name: /start speaking/i }));
    await act(async () => vi.advanceTimersByTime(61_000));
    await user.click(within(screen.getByRole("dialog")).getByRole("button", { name: "New topic" }));
    await act(async () => vi.advanceTimersByTime(50));
    expect(screen.getByRole("button", { name: /spinning/i })).toHaveFocus();
    await act(async () => vi.advanceTimersByTime(3000));
    expect(screen.getByRole("button", { name: "Spin again" })).toHaveFocus();
  });

  it("shows a friendly message when no topics are available", () => {
    render(<PracticeApp categories={[]} />);
    expect(screen.getByRole("alert")).toHaveTextContent(/no topics available/i);
  });
});
