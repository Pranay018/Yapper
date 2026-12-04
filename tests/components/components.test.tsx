import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { DurationToggle } from "@/components/DurationToggle";
import { Header } from "@/components/Header";
import { CategorySelector } from "@/components/practice/CategorySelector";
import { ModeSelector } from "@/components/practice/ModeSelector";
import { PracticeControls } from "@/components/practice/PracticeControls";
import { ResearchGuide } from "@/components/practice/ResearchGuide";
import { SpeechArc } from "@/components/practice/SpeechArc";
import { TimerRing } from "@/components/practice/TimerRing";
import { TopicCard } from "@/components/practice/TopicCard";
import { SettingsDialog } from "@/components/SettingsDialog";
import { PREFERENCES_KEY } from "@/lib/preferences";

const stored = () => JSON.parse(window.localStorage.getItem(PREFERENCES_KEY) ?? "{}");

describe("Header", () => {
  it("shows the brand linking home and a settings button", () => {
    render(<Header />);
    expect(screen.getByRole("link", { name: "Yapper home" })).toHaveAttribute("href", "/");
    expect(screen.getByText("Yapper")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
  });

  it("links to the Instagram profile in a new tab", () => {
    render(<Header />);
    const link = screen.getByRole("link", { name: /@yapper_56_x on instagram/i });
    expect(link).toHaveAttribute("href", "https://www.instagram.com/yapper_56_x/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", expect.stringContaining("noopener"));
  });
});

describe("ModeSelector", () => {
  it("renders both modes as a radio group with the current one checked", () => {
    render(<ModeSelector value="quick-fire" onChange={() => {}} />);
    const group = screen.getByRole("radiogroup", { name: "Practice mode" });
    expect(within(group).getByRole("radio", { name: /quick fire/i })).toBeChecked();
    expect(within(group).getByRole("radio", { name: /deep research/i })).not.toBeChecked();
  });

  it("calls onChange when another mode is picked", async () => {
    const onChange = vi.fn();
    render(<ModeSelector value="quick-fire" onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: /deep research/i }));
    expect(onChange).toHaveBeenCalledWith("deep-research");
  });

  it("does not emit an empty value when the active mode is clicked again", async () => {
    const onChange = vi.fn();
    render(<ModeSelector value="quick-fire" onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: /quick fire/i }));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("supports keyboard arrows", async () => {
    const onChange = vi.fn();
    render(<ModeSelector value="quick-fire" onChange={onChange} />);
    // Focusing updates Radix's roving-focus state, so it belongs inside act().
    act(() => screen.getByRole("radio", { name: /quick fire/i }).focus());
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("radio", { name: /deep research/i })).toHaveFocus();
  });

  it("can be disabled", () => {
    render(<ModeSelector value="quick-fire" onChange={() => {}} disabled />);
    for (const radio of screen.getAllByRole("radio")) expect(radio).toBeDisabled();
  });
});

describe("CategorySelector", () => {
  const categories = [
    { id: "general", label: "General Knowledge", quickFire: ["a", "b"], deepResearch: ["c", "d"] },
    { id: "science", label: "Science", quickFire: ["a", "b"], deepResearch: ["c", "d"] },
  ];

  it("shows the selected category", () => {
    render(<CategorySelector categories={categories} value="science" onChange={() => {}} />);
    expect(screen.getByRole("combobox", { name: "Topic category" })).toHaveTextContent("Science");
  });

  it("lists all categories and reports the choice", async () => {
    const onChange = vi.fn();
    render(<CategorySelector categories={categories} value="general" onChange={onChange} />);
    await userEvent.click(screen.getByRole("combobox", { name: "Topic category" }));
    const options = await screen.findAllByRole("option");
    expect(options.map((o) => o.textContent)).toEqual(["General Knowledge", "Science"]);
    await userEvent.click(screen.getByRole("option", { name: "Science" }));
    expect(onChange).toHaveBeenCalledWith("science");
  });
});

describe("TopicCard", () => {
  it("shows a helpful empty state before the first spin", () => {
    render(<TopicCard state="empty" topic={null} categoryLabel="Science" />);
    expect(screen.getByText("Spin for a topic")).toBeInTheDocument();
    expect(screen.getByText("Science")).toBeInTheDocument();
    expect(screen.queryByTestId("topic-text")).not.toBeInTheDocument();
  });

  it("shows the reel while spinning without announcing it", () => {
    render(<TopicCard state="spinning" topic="Clouds" categoryLabel="Science" />);
    expect(screen.getByText("Spinning…")).toBeInTheDocument();
    expect(screen.getByTestId("topic-text")).toHaveTextContent("Clouds");
    expect(screen.queryByText(/your topic: clouds/i)).not.toBeInTheDocument();
  });

  it("shows and announces the landed topic", () => {
    render(<TopicCard state="landed" topic="Gravity" categoryLabel="Science" />);
    expect(screen.getByText("Your topic")).toBeInTheDocument();
    expect(screen.getByTestId("topic-text")).toHaveTextContent("Gravity");
    expect(screen.getByText("Your topic: Gravity")).toHaveAttribute("aria-live", "polite");
  });
});

describe("PracticeControls (spin + start buttons)", () => {
  const setup = (props: Partial<Parameters<typeof PracticeControls>[0]> = {}) => {
    const onSpin = vi.fn();
    const onStart = vi.fn();
    render(
      <PracticeControls mode="quick-fire" hasTopic={false} spinning={false} onSpin={onSpin} onStart={onStart} {...props} />,
    );
    return { onSpin, onStart };
  };

  it("before a topic: Spin enabled, Start disabled", async () => {
    const { onSpin, onStart } = setup();
    await userEvent.click(screen.getByRole("button", { name: "Spin" }));
    expect(onSpin).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: /start speaking/i })).toBeDisabled();
    expect(onStart).not.toHaveBeenCalled();
  });

  it("while spinning: both unavailable and Spin shows progress", async () => {
    const { onSpin } = setup({ spinning: true });
    const spin = screen.getByRole("button", { name: /spinning/i });
    // aria-disabled (not `disabled`) so a keyboard user's focus isn't dropped mid-spin.
    expect(spin).toHaveAttribute("aria-disabled", "true");
    expect(spin).toHaveAttribute("aria-busy", "true");
    act(() => spin.focus());
    await userEvent.keyboard("{Enter}");
    expect(onSpin).not.toHaveBeenCalled();
    expect(screen.getByRole("button", { name: /start speaking/i })).toBeDisabled();
  });

  it("with a topic: Spin again + Start speaking", async () => {
    const { onStart } = setup({ hasTopic: true });
    expect(screen.getByRole("button", { name: "Spin again" })).toBeEnabled();
    await userEvent.click(screen.getByRole("button", { name: /start speaking/i }));
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it("labels Start for Deep Research", () => {
    setup({ hasTopic: true, mode: "deep-research" });
    expect(screen.getByRole("button", { name: /start research/i })).toBeInTheDocument();
  });
});

describe("DurationToggle", () => {
  it("marks the current duration and reports changes as numbers", async () => {
    const onChange = vi.fn();
    render(<DurationToggle label="Speaking time" options={[1, 2, 3, 5]} value={2} onChange={onChange} />);
    expect(screen.getByRole("radio", { name: "2 minutes" })).toBeChecked();
    await userEvent.click(screen.getByRole("radio", { name: "5 minutes" }));
    expect(onChange).toHaveBeenCalledWith(5);
  });

  it("never reports an empty value", async () => {
    const onChange = vi.fn();
    render(<DurationToggle label="Speaking time" options={[1, 2]} value={1} onChange={onChange} />);
    await userEvent.click(screen.getByRole("radio", { name: "1 minute" }));
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("TimerRing", () => {
  it("shows m:ss digits and an accessible remaining-time label", () => {
    render(<TimerRing progress={0.25} seconds={95} variant="speaking" caption="Remaining" />);
    expect(screen.getByTestId("timer-digits")).toHaveTextContent("1:35");
    expect(screen.getByRole("timer")).toHaveAccessibleName("1 minute 35 seconds remaining");
  });

  it("draws progress proportionally (clamped)", () => {
    const { container, rerender } = render(
      <TimerRing progress={0} seconds={60} variant="research" caption="Remaining" />,
    );
    const ring = () => container.querySelectorAll("circle")[1];
    const full = Number(ring().getAttribute("stroke-dasharray"));
    expect(Number(ring().getAttribute("stroke-dashoffset"))).toBeCloseTo(full);
    rerender(<TimerRing progress={0.5} seconds={30} variant="research" caption="Remaining" />);
    expect(Number(ring().getAttribute("stroke-dashoffset"))).toBeCloseTo(full / 2);
    rerender(<TimerRing progress={4} seconds={0} variant="research" caption="Done" />);
    expect(Number(ring().getAttribute("stroke-dashoffset"))).toBeCloseTo(0);
  });
});

describe("SpeechArc", () => {
  it("highlights the current stage and marks earlier ones reached", () => {
    render(<SpeechArc stage={2} />);
    const items = screen.getAllByRole("listitem");
    expect(items.map((i) => i.getAttribute("data-reached"))).toEqual(["true", "true", "false"]);
    expect(items[1]).toHaveAttribute("aria-current", "step");
    expect(items[0]).not.toHaveAttribute("aria-current");
  });
});

describe("ResearchGuide", () => {
  it("lists the What / So what / Now what framework", () => {
    render(<ResearchGuide />);
    const guide = screen.getByRole("region", { name: "Research guide" });
    expect(within(guide).getAllByRole("listitem")).toHaveLength(3);
    for (const t of ["What?", "So what?", "Now what?"]) expect(within(guide).getByText(t)).toBeInTheDocument();
  });
});

describe("SettingsDialog", () => {
  it("opens, shows current settings and saves changes instantly", async () => {
    const user = userEvent.setup();
    render(<SettingsDialog />);
    await user.click(screen.getByRole("button", { name: "Settings" }));
    const dialog = await screen.findByRole("dialog", { name: "Settings" });

    const speaking = within(dialog).getByRole("radiogroup", { name: "Speaking time" });
    const research = within(dialog).getByRole("radiogroup", { name: "Research time" });
    expect(within(speaking).getByRole("radio", { name: "2 minutes" })).toBeChecked();
    expect(within(research).getByRole("radio", { name: "10 minutes" })).toBeChecked();

    await user.click(within(research).getByRole("radio", { name: "20 minutes" }));
    await user.click(within(speaking).getByRole("radio", { name: "3 minutes" }));
    await user.click(within(dialog).getByRole("switch", { name: "Sound effects" }));

    expect(stored()).toMatchObject({ researchMinutes: 20, speakingMinutes: 3, soundEnabled: false });
    expect(within(dialog).getByRole("switch", { name: "Sound effects" })).not.toBeChecked();
  });

  it("closes with Done and with Escape, returning focus to the trigger", async () => {
    const user = userEvent.setup();
    render(<SettingsDialog />);
    const trigger = screen.getByRole("button", { name: "Settings" });
    await user.click(trigger);
    await user.click(await screen.findByRole("button", { name: "Done" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    await screen.findByRole("dialog");
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
