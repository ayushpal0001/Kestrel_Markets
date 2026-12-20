"use client";

import { useState } from "react";
import { ArrowRight, Lightbulb, RotateCcw, Star } from "lucide-react";
import { Art } from "@/components/ui/art";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Confetti } from "@/components/ui/confetti";

type Question = {
  prompt: string;
  options: string[];
  answer: number;
  why: string;
};

const questions: Question[] = [
  {
    prompt: "A 78% payout means a $100 stake returns...",
    options: ["$178 on a win, including your stake", "$78 on a win", "$178 on a loss", "Nothing on a win"],
    answer: 0,
    why: "Payout is shown as the total return including the stake, so $100 x 1.78 = $178 on a win.",
  },
  {
    prompt: "In an Up trade, you win when...",
    options: [
      "The settlement price is higher than your locked entry price",
      "The settlement price is lower than your entry price",
      "The price is exactly the same",
      "The market is up at any point during the trade",
    ],
    answer: 0,
    why: "Up/Down is judged at expiry against the locked entry price, not by an intraday touch.",
  },
  {
    prompt: "If the price equals your entry price at expiry, the trade is...",
    options: ["A tie and the stake is refunded", "A loss", "A win", "Void only if you asked"],
    answer: 0,
    why: "A tie is not a loss. The stake comes back, and ties are excluded from loss-rate statistics.",
  },
  {
    prompt: "Why use a demo account?",
    options: [
      "To practise with virtual funds and no real money at risk",
      "To get a guaranteed profit",
      "To bypass risk limits",
      "To trade with someone else's money",
    ],
    answer: 0,
    why: "Demo mode is for learning the flow and the numbers. It cannot make a real-money outcome predictable.",
  },
  {
    prompt: "What should you check before a trade?",
    options: [
      "Payout, stake, expiry and the risk you can accept",
      "Only the colour of the chart",
      "Whether someone online said it would win",
      "Nothing; the market decides everything",
    ],
    answer: 0,
    why: "The payout, stake, expiry and your own risk limit are the numbers you control before the trade.",
  },
  {
    prompt: "Where does the settlement price come from?",
    options: [
      "The server's persisted price and clock",
      "Your browser's clock",
      "The last click you made",
      "A random number shown on the screen",
    ],
    answer: 0,
    why: "The server owns entry, expiry and settlement so the result cannot be changed by the client.",
  },
];

export function EducationQuiz() {
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [done, setDone] = useState(false);

  const question = questions[index];
  const answered = selected !== null;
  const correct = selected === question.answer;

  const choose = (option: number) => {
    if (answered) return;
    setSelected(option);
    if (option === question.answer) setScore((value) => value + 1);
  };

  const next = () => {
    if (index < questions.length - 1) {
      setIndex((value) => value + 1);
      setSelected(null);
    } else {
      setDone(true);
    }
  };

  const restart = () => {
    setIndex(0);
    setScore(0);
    setSelected(null);
    setDone(false);
  };

  if (done) {
    const perfect = score === questions.length;
    return (
      <>
        <Confetti active={perfect} />
        <Card className="overflow-hidden">
          <CardHeader className="items-center text-center">
            <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gold/15 text-gold">
              <Star className="h-6 w-6" />
            </span>
            <CardTitle className="mt-3 text-xl">Quiz complete</CardTitle>
            <p className="text-sm text-muted">
              {perfect ? "Perfect score. You know the basics." : `You scored ${score} of ${questions.length}. Try again to beat it.`}
            </p>
          </CardHeader>
          <CardContent className="text-center">
            <Art src="quiz-illustration.svg" alt="" decorative className="mx-auto h-28 w-auto max-w-[240px]" />
            <div className="mx-auto mt-2 flex h-20 w-20 items-center justify-center rounded-full border border-gold/30 bg-gold/10 text-3xl font-semibold text-gold animate-pop">
              {score}
              <span className="ml-0.5 text-sm text-muted">/{questions.length}</span>
            </div>
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={restart}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-panel2 px-4 py-2.5 text-sm font-semibold text-ink transition-colors hover:border-accent/40 hover:text-accent"
            >
              <RotateCcw className="h-4 w-4" /> Try again
            </button>
          </div>
        </CardContent>
        </Card>
      </>
    );
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant="blue">Interactive quiz</Badge>
              <span className="text-[11px] text-muted">
                {score}/{questions.length} stars
              </span>
            </div>
            <CardTitle className="mt-2 text-lg">Quick check: payouts, expiry and risk</CardTitle>
          </div>
          <Lightbulb className="h-5 w-5 shrink-0 text-accent" />
        </div>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-panel2">
          <div
            className="h-full rounded-full bg-gradient-to-r from-accent to-up transition-all duration-300"
            style={{ width: `${Math.round(((index + (answered ? 1 : 0)) / questions.length) * 100)}%` }}
          />
        </div>
      </CardHeader>
      <CardContent>
        <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
          Question {index + 1} of {questions.length}
        </p>
        <h3 className="mt-2 text-base font-semibold text-ink">{question.prompt}</h3>
        <div className="mt-3 grid gap-2">
          {question.options.map((option, optionIndex) => {
            const isCorrect = optionIndex === question.answer;
            const isSelected = optionIndex === selected;
            const state = answered
              ? isCorrect
                ? "border-up/60 bg-up/10 text-ink"
                : isSelected
                  ? "border-down/60 bg-down/10 text-ink"
                  : "border-line bg-panel2 text-muted"
              : "border-line bg-panel2 text-ink hover:border-accent/40 hover:bg-accent/5";
            return (
              <button
                key={option}
                type="button"
                onClick={() => choose(optionIndex)}
                disabled={answered}
                className={`rounded-xl border px-3 py-2.5 text-left text-sm transition-all duration-200 disabled:cursor-default ${state}`}
              >
                <span className="font-medium">{option}</span>
              </button>
            );
          })}
        </div>

        {answered && (
          <div
            key={selected}
            className="animate-pop mt-3 rounded-xl border border-line bg-bg2/40 p-3 text-xs leading-relaxed text-muted"
          >
            <p className={`font-semibold ${correct ? "text-up" : "text-down"}`}>
              {correct ? "Correct" : "Not quite"}. {question.why}
            </p>
          </div>
        )}

        <div className="mt-4 flex items-center justify-between gap-3">
          <p className="text-[11px] text-muted">
            <Star className="mr-1 inline h-3.5 w-3.5 text-gold" />
            Practice only; no money is placed.
          </p>
          <button
            type="button"
            onClick={next}
            disabled={!answered}
            className="inline-flex items-center gap-1.5 rounded-xl bg-accent px-3.5 py-2 text-xs font-semibold text-white transition-all hover:bg-accent/90 disabled:pointer-events-none disabled:opacity-40"
          >
            {index === questions.length - 1 ? "See result" : "Next question"} <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </CardContent>
    </Card>
  );
}