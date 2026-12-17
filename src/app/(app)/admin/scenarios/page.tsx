'use client';

import { useState, useEffect } from 'react';
import { Shield, Plus, CheckCircle2, Play, AlertCircle, FileEdit, Send } from 'lucide-react';

interface ScenarioItem {
  id: string;
  slug: string;
  title: string;
  status: string;
  versions: Array<{
    id: string;
    version: number;
    title: string;
    summary: string;
    industry: string;
    difficulty: string;
    publishedAt: string | null;
    createdAt: string;
  }>;
  updatedAt: string;
}

export default function AdminScenariosPage() {
  const [scenarios, setScenarios] = useState<ScenarioItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [versionNote, setVersionNote] = useState('');
  const [validatingId, setValidatingId] = useState<string | null>(null);
  const [validationResult, setValidationResult] = useState<any | null>(null);
  const [error, setError] = useState('');

  const fetchScenarios = async () => {
    try {
      const res = await fetch('/api/admin/scenarios');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) setScenarios(data);
      } else {
        const data = await res.json();
        setError(data.error || 'Unable to load the scenario registry.');
      }
    } catch (e) {
      console.error(e);
      setError('Unable to load the scenario registry. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchScenarios();
  }, []);

  const handleValidate = async (scenarioId: string) => {
    setError('');
    setValidatingId(scenarioId);
    setValidationResult(null);
    try {
      const res = await fetch(`/api/admin/scenarios/${scenarioId}/validate`, { method: 'POST' });
      const data = await res.json();
      if (res.ok) {
        setValidationResult({ scenarioId, data });
      } else {
        setError(data.error || 'Unable to validate this scenario.');
      }
    } catch (e) {
      console.error(e);
      setError('Unable to validate this scenario. Please try again.');
    } finally {
      setValidatingId(null);
    }
  };

  const handlePublish = async (scenarioId: string) => {
    if (!versionNote) {
      alert('Version note is required to publish.');
      return;
    }

    try {
      setError('');
      const res = await fetch(`/api/admin/scenarios/${scenarioId}/publish`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ versionNote }),
      });

      if (res.ok) {
        alert('Scenario published successfully!');
        setPublishingId(null);
        setVersionNote('');
        fetchScenarios();
      } else {
        const err = await res.json();
        alert(err.error || 'Publish failed');
      }
    } catch (e) {
      console.error(e);
      setError('Unable to publish this scenario. Please try again.');
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-brand-400 font-bold text-xs">
            <Shield className="h-4 w-4" /> Admin Scenario Command
          </div>
          <h1 className="text-3xl font-extrabold text-text-primary mt-1">Scenario Authoring & Versioning</h1>
          <p className="text-text-secondary text-sm mt-0.5">
            Create, validate dry runs, version, and publish immutable training scenarios.
          </p>
        </div>
      </div>

      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-xl border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      {loading ? (
        <div className="text-center py-12 text-xs text-text-tertiary">Loading scenario registry...</div>
      ) : (
        <div className="rounded-2xl bg-surface-1 border border-border-subtle overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-surface-2 text-text-primary uppercase border-b border-border-subtle">
                <tr>
                  <th className="px-4 py-3">Slug / Title</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Version</th>
                  <th className="px-4 py-3">Industry / Difficulty</th>
                  <th className="px-4 py-3">Published Date</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {scenarios.map((s) => {
                  const latest = s.versions[0];
                  return (
                    <tr key={s.id} className="hover:bg-surface-2/40">
                      <td className="px-4 py-3 font-bold text-text-primary">
                        <div>{s.title}</div>
                        <div className="font-mono text-[10px] text-text-tertiary">{s.slug}</div>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] ${
                          s.status === 'PUBLISHED' ? 'bg-success/15 text-success' : 'bg-warning/15 text-warning'
                        }`}>
                          {s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-brand-400">
                        v{latest?.version || 1}
                      </td>
                      <td className="px-4 py-3 text-text-secondary">
                        {latest?.industry} • {latest?.difficulty}
                      </td>
                      <td className="px-4 py-3 text-text-tertiary">
                        {latest?.publishedAt ? new Date(latest.publishedAt).toLocaleDateString() : 'Draft'}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          onClick={() => handleValidate(s.id)}
                          disabled={validatingId === s.id}
                          className="px-3 py-1.5 rounded-lg bg-surface-2 hover:bg-surface-3 font-semibold text-text-primary transition-all"
                        >
                          {validatingId === s.id ? 'Validating...' : 'Dry Run Test'}
                        </button>
                        {s.status !== 'PUBLISHED' && (
                          <button
                            onClick={() => setPublishingId(s.id)}
                            className="px-3 py-1.5 rounded-lg bg-brand-500 hover:bg-brand-600 font-bold text-white transition-all"
                          >
                            Publish
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Validation Result Modal */}
      {validationResult && (
        <div className="rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4 animate-fade-in text-xs">
          <div className="flex items-center justify-between border-b border-border-subtle pb-3">
            <h3 className="text-base font-bold text-text-primary flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-success" />
              Scenario Validation & Dry Run Results
            </h3>
            <button onClick={() => setValidationResult(null)} className="text-text-tertiary hover:text-text-primary">
              Close
            </button>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl bg-surface-2 p-3">
              <span className="text-text-tertiary block">Invariant Validation:</span>
              <span className={`font-bold text-sm ${validationResult.data.valid ? 'text-success' : 'text-danger'}`}>
                {validationResult.data.valid ? 'PASSED (100% Invariants Clear)' : 'FAILED'}
              </span>
            </div>
            <div className="rounded-xl bg-surface-2 p-3">
              <span className="text-text-tertiary block">Simulated Duration:</span>
              <span className="font-mono font-bold text-sm text-brand-400">
                {validationResult.data.dryRunSnapshots?.length || 0} Days
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Publish Modal */}
      {publishingId && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-surface-1 border border-border-subtle p-6 space-y-4 animate-scale-in">
            <h3 className="text-lg font-bold text-text-primary">Publish Scenario Version</h3>
            <p className="text-xs text-text-secondary">
              Publishing creates an immutable version note. Existing campaigns running on prior versions will remain unchanged.
            </p>

            <div>
              <label className="block text-xs font-bold text-text-primary mb-1">Version Note</label>
              <textarea
                value={versionNote}
                onChange={(e) => setVersionNote(e.target.value)}
                placeholder="Describe what changed in this version..."
                rows={3}
                className="w-full rounded-xl bg-surface-2 border border-border-subtle p-3 text-xs text-text-primary outline-none focus:border-brand-500"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                onClick={() => setPublishingId(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-text-secondary"
              >
                Cancel
              </button>
              <button
                onClick={() => handlePublish(publishingId)}
                className="px-5 py-2.5 rounded-xl bg-brand-500 hover:bg-brand-600 text-xs font-bold text-white shadow-lg"
              >
                Publish Version
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
