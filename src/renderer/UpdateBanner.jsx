import { useEffect, useState } from 'react';

/**
 * Shown whenever a newer release exists.
 *
 * There is deliberately no "don't show again" - the check runs on every
 * launch, so dismissing it only clears it for this session. An update nobody
 * hears about twice is an update most people never install.
 */
export default function UpdateBanner() {
  const [update, setUpdate] = useState(null);
  const [percent, setPercent] = useState(null);
  const [ready, setReady] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const off = [
      window.shelf.onUpdateAvailable(setUpdate),
      window.shelf.onUpdateProgress(({ percent: p }) => setPercent(p)),
      window.shelf.onUpdateReady(() => setReady(true)),
    ];
    window.shelf.checkForUpdate();
    return () => off.forEach((fn) => fn());
  }, []);

  if (!update || dismissed) return null;

  const downloading = percent !== null && !ready;

  return (
    <div className="update">
      <span className="update-dot" />

      <span className="update-text">
        {ready
          ? `Shelf ${update.version} is ready to install`
          : downloading
            ? `Downloading ${update.version}…`
            : `Shelf ${update.version} is available`}
      </span>

      {downloading && (
        <span className="update-bar">
          <span className="update-fill" style={{ width: `${percent}%` }} />
        </span>
      )}

      {ready ? (
        <button className="update-action" onClick={() => window.shelf.installUpdate()}>
          Restart &amp; install
        </button>
      ) : (
        !downloading && (
          <button
            className="update-action"
            onClick={() => {
              setPercent(0);
              window.shelf.downloadUpdate();
            }}
          >
            Update now
          </button>
        )
      )}

      <button className="update-later" onClick={() => setDismissed(true)} title="Remind me next launch">
        Later
      </button>
    </div>
  );
}
