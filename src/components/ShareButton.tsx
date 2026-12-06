import { share, shareText, type ShareInput } from '../lib/share';
import { S } from '../strings';

export function ShareButton({ result, toast }: { result: ShareInput; toast: (message: string) => void }) {
  const text = shareText(result);
  const onClick = async () => {
    const outcome = await share(text);
    if (outcome === 'copied') toast(S.copied);
    else if (outcome === 'failed') toast(S.copyFailed);
  };
  return (
    <div className="share">
      <pre aria-label={S.shareLabel}>{text}</pre>
      <button className="primary" onClick={onClick}>
        {S.share}
      </button>
    </div>
  );
}
