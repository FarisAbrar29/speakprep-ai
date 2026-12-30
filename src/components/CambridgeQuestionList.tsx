'use client';

import { Check, CheckCircle2, LocateFixed, XCircle } from 'lucide-react';
import { CambridgeQuestion } from '@/data/ieltsContentTypes';
import { gradeQuestion } from '@/lib/grading';

export type AnswerMap = Record<string, string | string[]>;

interface CambridgeQuestionListProps {
  questions: CambridgeQuestion[];
  answers: AnswerMap;
  onChange: (questionId: string, value: string | string[]) => void;
  submitted: boolean;
  onJumpToEvidence?: (evidence: string) => void;
}

const QUESTION_TYPE_LABEL: Record<string, string> = {
  'true-false-not-given': 'True / False / Not Given',
  'yes-no-not-given': 'Yes / No / Not Given',
  'multiple-choice-single': 'Pilihan Ganda',
  'multiple-choice-multiple': 'Pilih Beberapa Jawaban',
  'matching-headings': 'Matching Headings',
  'matching-information': 'Matching Information',
  'sentence-completion': 'Lengkapi Kalimat',
  'short-answer': 'Jawaban Singkat',
  'form-completion': 'Lengkapi Formulir',
  'note-completion': 'Lengkapi Catatan',
  'table-completion': 'Lengkapi Tabel',
};

export function CambridgeQuestionList({
  questions,
  answers,
  onChange,
  submitted,
  onJumpToEvidence,
}: CambridgeQuestionListProps) {
  const toggleMultiOption = (q: CambridgeQuestion, optionId: string) => {
    if (submitted) return;
    const current = Array.isArray(answers[q.id]) ? (answers[q.id] as string[]) : [];
    const maxAllowed = Array.isArray(q.answer) ? q.answer.length : 2;
    if (current.includes(optionId)) {
      onChange(
        q.id,
        current.filter((id) => id !== optionId)
      );
    } else if (current.length < maxAllowed) {
      onChange(q.id, [...current, optionId]);
    } else {
      onChange(q.id, [...current.slice(1), optionId]);
    }
  };

  return (
    <div className="space-y-4">
      {questions.map((q) => {
        const userAns = answers[q.id];
        const graded = submitted ? gradeQuestion(q, userAns) : null;

        const cardBorderClass = !submitted
          ? 'border-border'
          : graded?.correct
            ? 'border-accent-strong/60 bg-accent/10'
            : 'border-danger/60 bg-danger/5';

        return (
          <div
            key={q.id}
            id={`question-${q.id}`}
            className={`paper scroll-mt-36 space-y-3 p-4 ${cardBorderClass}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="flex h-6 w-6 items-center justify-center rounded-md border border-border bg-muted text-xs font-extrabold text-foreground tabular-nums">
                  {q.number}
                </span>
                <span className="rounded-md border border-border bg-muted/60 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                  {QUESTION_TYPE_LABEL[q.type] ?? q.type}
                </span>
                {q.wordLimit && (
                  <span className="rounded-md border border-streak/40 bg-streak/10 px-2 py-0.5 text-[10px] font-bold text-streak">
                    Maks. {q.wordLimit} kata
                  </span>
                )}
              </div>

              {submitted && graded && (
                <span
                  className={`inline-flex items-center gap-1 text-xs font-bold ${
                    graded.correct ? 'text-accent-strong' : 'text-danger'
                  }`}
                >
                  {graded.correct ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" /> Benar
                    </>
                  ) : (
                    <>
                      <XCircle className="h-4 w-4" /> Kunci: {graded.correctAnswerDisplay}
                    </>
                  )}
                </span>
              )}
            </div>

            <p className="text-sm font-semibold leading-relaxed text-foreground">
              {q.prompt}
            </p>

            {/* TRUE / FALSE / NOT GIVEN or YES / NO / NOT GIVEN */}
            {(q.type === 'true-false-not-given' || q.type === 'yes-no-not-given') && (
              <div className="flex flex-wrap gap-2">
                {(q.type === 'true-false-not-given'
                  ? ['TRUE', 'FALSE', 'NOT GIVEN']
                  : ['YES', 'NO', 'NOT GIVEN']
                ).map((choice) => {
                  const selected = userAns === choice;
                  return (
                    <button
                      key={choice}
                      type="button"
                      disabled={submitted}
                      onClick={() => onChange(q.id, choice)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                        selected
                          ? 'border-accent-strong bg-accent text-accent-foreground shadow-sm ring-2 ring-accent-strong/35'
                          : 'border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                      {choice}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Single Choice */}
            {q.type === 'multiple-choice-single' && q.options && (
              <div className="space-y-2">
                {q.options.map((opt) => {
                  const selected = userAns === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={submitted}
                      onClick={() => onChange(q.id, opt.id)}
                      className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition ${
                        selected
                          ? 'border-accent-strong bg-accent/20 font-bold text-foreground ring-2 ring-accent-strong/35'
                          : 'border-border bg-background text-foreground/90 hover:border-foreground/40 hover:bg-muted/60'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[11px] font-extrabold ${
                          selected
                            ? 'border-accent-strong bg-accent text-accent-foreground'
                            : 'border-border bg-muted text-muted-foreground'
                        }`}
                      >
                        {opt.id}
                      </span>
                      <span className="flex-1 leading-relaxed">{opt.text}</span>
                      {selected && (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Multiple Choice Multiple */}
            {q.type === 'multiple-choice-multiple' && q.options && (
              <div className="space-y-2">
                <p className="text-[11px] font-semibold text-muted-foreground">
                  Pilih {Array.isArray(q.answer) ? q.answer.length : 2} opsi yang tepat:
                </p>
                {q.options.map((opt) => {
                  const selectedArr = Array.isArray(userAns) ? userAns : [];
                  const selected = selectedArr.includes(opt.id);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={submitted}
                      onClick={() => toggleMultiOption(q, opt.id)}
                      className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition ${
                        selected
                          ? 'border-accent-strong bg-accent/20 font-bold text-foreground ring-2 ring-accent-strong/35'
                          : 'border-border bg-background text-foreground/90 hover:border-foreground/40 hover:bg-muted/60'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[11px] font-extrabold ${
                          selected
                            ? 'border-accent-strong bg-accent text-accent-foreground'
                            : 'border-border bg-muted text-muted-foreground'
                        }`}
                      >
                        {opt.id}
                      </span>
                      <span className="flex-1 leading-relaxed">{opt.text}</span>
                      {selected && (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Matching Headings */}
            {q.type === 'matching-headings' && q.matchingOptions && (
              <div className="space-y-2">
                {q.matchingOptions.map((headingText, idx) => {
                  const letter = String.fromCharCode(65 + idx);
                  const selected = userAns === letter;
                  return (
                    <button
                      key={letter}
                      type="button"
                      disabled={submitted}
                      onClick={() => onChange(q.id, letter)}
                      className={`flex w-full items-start gap-2.5 rounded-xl border p-3 text-left text-xs transition ${
                        selected
                          ? 'border-accent-strong bg-accent/20 font-bold text-foreground ring-2 ring-accent-strong/35'
                          : 'border-border bg-background text-foreground/90 hover:border-foreground/40 hover:bg-muted/60'
                      }`}
                    >
                      <span
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border text-[11px] font-extrabold ${
                          selected
                            ? 'border-accent-strong bg-accent text-accent-foreground'
                            : 'border-border bg-muted text-muted-foreground'
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="flex-1 leading-relaxed">{headingText}</span>
                      {selected && (
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Matching Information (Paragraph Labels) */}
            {q.type === 'matching-information' && q.paragraphLabels && (
              <div className="flex flex-wrap gap-2">
                {q.paragraphLabels.map((label) => {
                  const selected = userAns === label;
                  return (
                    <button
                      key={label}
                      type="button"
                      disabled={submitted}
                      onClick={() => onChange(q.id, label)}
                      className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition ${
                        selected
                          ? 'border-accent-strong bg-accent text-accent-foreground shadow-sm ring-2 ring-accent-strong/35'
                          : 'border-border bg-background text-muted-foreground hover:border-foreground/40 hover:text-foreground'
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                      Paragraf {label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Text Input Types */}
            {(q.type === 'sentence-completion' ||
              q.type === 'short-answer' ||
              q.type === 'form-completion' ||
              q.type === 'note-completion' ||
              q.type === 'table-completion') && (
              <input
                type="text"
                disabled={submitted}
                value={typeof userAns === 'string' ? userAns : ''}
                onChange={(e) => onChange(q.id, e.target.value)}
                placeholder="Ketik jawaban singkat sesuai teks/audio..."
                className="w-full rounded-xl border border-input bg-background px-3.5 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-accent-strong focus:outline-none focus:ring-2 focus:ring-accent-strong/25 disabled:opacity-80"
              />
            )}

            {/* Review Explanation */}
            {submitted && (
              <div className="space-y-1.5 rounded-xl border border-border bg-muted/55 p-3 text-xs">
                <p className="leading-relaxed text-foreground">
                  <strong>Penjelasan:</strong> {q.explanation}
                </p>
                {q.evidence && (
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <p className="flex-1 italic text-muted-foreground">
                      <strong>Bukti:</strong> {q.evidence}
                    </p>
                    {onJumpToEvidence && (
                      <button
                        type="button"
                        onClick={() => onJumpToEvidence(q.evidence!)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-accent-strong/40 bg-accent/20 px-2.5 py-1 text-[11px] font-bold text-foreground hover:brightness-95"
                      >
                        <LocateFixed className="h-3 w-3 text-accent-strong" />
                        Sorot di Bacaan
                      </button>
                    )}
                  </div>
                )}
                {q.notGivenNote && (
                  <p className="text-muted-foreground">
                    <strong>Catatan:</strong> {q.notGivenNote}
                  </p>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
