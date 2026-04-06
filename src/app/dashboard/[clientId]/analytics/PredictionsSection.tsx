import type { Prediction } from './types';

type Props = {
  predictions: Prediction[];
};

export function PredictionsSection({ predictions }: Props) {
  if (predictions.length === 0) {
    return (
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <h2 className="text-lg font-semibold text-slate-900 mb-2">Predicted vs actual</h2>
        <p className="text-sm text-slate-500">No predictions yet. Predictions appear here once the AI strategy engine generates growth forecasts for this brand.</p>
      </section>
    );
  }

  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Predicted vs actual</h2>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="border-b border-slate-200">
              <th className="text-left py-2 font-medium text-slate-700">Metric</th>
              <th className="text-left py-2 font-medium text-slate-700">Timeframe</th>
              <th className="text-right py-2 font-medium text-slate-700">Predicted</th>
              <th className="text-right py-2 font-medium text-slate-700">Actual</th>
              <th className="text-right py-2 font-medium text-slate-700">Confidence</th>
            </tr>
          </thead>
          <tbody>
            {predictions.map((p) => (
              <tr key={p.id} className="border-b border-slate-100">
                <td className="py-2 capitalize">{p.predictionType}</td>
                <td className="py-2">{p.timeframe}</td>
                <td className="py-2 text-right">{p.predictedValue.toLocaleString()}</td>
                <td className="py-2 text-right">{p.actualValue != null ? p.actualValue.toLocaleString() : '—'}</td>
                <td className="py-2 text-right">{p.confidence}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
