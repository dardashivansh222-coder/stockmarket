import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import type { JournalEntry } from "@/lib/types";
import { Plus, Trash2, ScrollText } from "lucide-react";

const EMPTY = { symbol: "", strategy: "", reason: "", mistakes: "", observations: "", outcome: "" };

export function JournalPage() {
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [form, setForm] = useState(EMPTY);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    const { data } = await supabase.from("journal_entries").select("*").order("created_at", { ascending: false });
    setEntries((data ?? []) as JournalEntry[]);
  }

  async function save() {
    if (!form.symbol && !form.observations) return;
    const { data, error } = await supabase
      .from("journal_entries")
      .insert({
        symbol: form.symbol || null,
        strategy: form.strategy || null,
        reason: form.reason || null,
        mistakes: form.mistakes || null,
        observations: form.observations || null,
        outcome: form.outcome || null,
      })
      .select()
      .maybeSingle();
    if (!error && data) {
      setEntries((prev) => [data as JournalEntry, ...prev]);
      setForm(EMPTY);
      setOpen(false);
    }
  }

  async function remove(id: string) {
    await supabase.from("journal_entries").delete().eq("id", id);
    setEntries((prev) => prev.filter((e) => e.id !== id));
  }

  return (
    <div className="space-y-4 max-w-4xl">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <ScrollText className="w-5 h-5 text-accent-primary" />
          <h1 className="text-xl font-bold">Trading Journal</h1>
        </div>
        <button className="btn-primary" onClick={() => setOpen(!open)}>
          <Plus className="w-4 h-4 inline mr-1" /> {open ? "Close" : "New Entry"}
        </button>
      </div>

      {open && (
        <div className="card p-4 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Symbol (optional)" value={form.symbol} onChange={(v) => setForm({ ...form, symbol: v.toUpperCase() })} placeholder="e.g. RELIANCE" />
            <Field label="Strategy used" value={form.strategy} onChange={(v) => setForm({ ...form, strategy: v })} placeholder="e.g. breakout, swing, averaging" />
            <Field label="Reason for trade" value={form.reason} onChange={(v) => setForm({ ...form, reason: v })} placeholder="Why did you buy/sell?" />
            <Field label="Outcome" value={form.outcome} onChange={(v) => setForm({ ...form, outcome: v })} placeholder="Profit, loss, still holding..." />
          </div>
          <Field label="Mistakes made" value={form.mistakes} onChange={(v) => setForm({ ...form, mistakes: v })} placeholder="What would you do differently?" textarea />
          <Field label="Observations" value={form.observations} onChange={(v) => setForm({ ...form, observations: v })} placeholder="Market observations, patterns noticed, emotions..." textarea />
          <button className="btn-primary" onClick={() => void save()}>Save Entry</button>
        </div>
      )}

      <div className="space-y-3">
        {entries.length === 0 && (
          <div className="card p-8 text-center text-sm text-slate-400">
            No journal entries yet. Recording why you trade is the single fastest way to improve.
          </div>
        )}
        {entries.map((e) => (
          <div key={e.id} className="card p-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  {e.symbol && <span className="font-semibold text-sm">{e.symbol}</span>}
                  <span className="text-xs text-slate-400">{e.trade_date}</span>
                  {e.outcome && <span className="badge bg-panel-light dark:bg-panel-dark text-xs">{e.outcome}</span>}
                </div>
                <div className="mt-2 space-y-1 text-sm">
                  {e.strategy && <p><span className="text-slate-400 text-xs uppercase">Strategy:</span> {e.strategy}</p>}
                  {e.reason && <p><span className="text-slate-400 text-xs uppercase">Reason:</span> {e.reason}</p>}
                  {e.mistakes && <p><span className="text-slate-400 text-xs uppercase">Mistakes:</span> {e.mistakes}</p>}
                  {e.observations && <p><span className="text-slate-400 text-xs uppercase">Observations:</span> {e.observations}</p>}
                </div>
              </div>
              <button onClick={() => void remove(e.id)} className="p-1.5 rounded text-slate-400 hover:text-loss shrink-0" title="Delete entry">
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, placeholder, textarea }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; textarea?: boolean;
}) {
  return (
    <div>
      <label className="text-xs text-slate-500 dark:text-slate-400">{label}</label>
      {textarea ? (
        <textarea className="input mt-1 h-20 resize-none" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      ) : (
        <input className="input mt-1" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
      )}
    </div>
  );
}
