import { share, shareText, type ShareInput } from '../lib/share';

export function ShareButton({ result, toast }: { result: ShareInput; toast: (message: string) => void }) {
  const text = shareText(result);
  const onClick = async () => {
    const outcome = await share(text);
    if (outcome === 'copied') toast('Copied! Paste it in WhatsApp');
    else if (outcome === 'failed') toast("Couldn't copy. Long-press the grid to copy it.");
  };
  return (
    <div className="share">
      <pre aria-label="Your result to share">{text}</pre>
      <button className="primary" onClick={onClick}>
        Share
      </button>
    </div>
  );
}
