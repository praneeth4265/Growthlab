'use client';

import './globals.css';
import './ui.css';

/** Only when the outermost layout itself fails, so it cannot rely on anything else. */
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="en">
      <body>
        <title>Something broke | GrowthLab</title>
        <main className="ui dead-end">
          <div>
            <h1>Something broke on our side</h1>
            <p>Your runs are saved after every day, so nothing you finished is lost.</p>
            <button type="button" className="btn btn-ink" onClick={() => retry()}>Try again</button>
          </div>
        </main>
      </body>
    </html>
  );
}
