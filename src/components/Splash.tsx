import crest from "../../assets/branding/smkmil-crest.png";

interface SplashProps {
  leaving: boolean;
  message: string;
}

export function Splash({ leaving, message }: SplashProps) {
  return (
    <div
      aria-label="e-Munshi Desktop is starting"
      aria-live="polite"
      className={`splash${leaving ? " splash--leaving" : ""}`}
      role="status"
    >
      <div className="splash__glow splash__glow--one" aria-hidden="true" />
      <div className="splash__glow splash__glow--two" aria-hidden="true" />
      <div className="splash__content">
        <div className="splash__crest-frame">
          <img
            alt="SMK Munshi Ibrahim school crest"
            className="splash__crest"
            height="144"
            src={crest}
            width="132"
          />
        </div>
        <p className="splash__family">e-Munshi Digital Ecosystem</p>
        <h1 className="splash__title">
          e-Munshi <span>Desktop</span>
        </h1>
        <p className="splash__tagline">SMK Munshi Ibrahim · Labis, Johor</p>
        <div className="splash__progress" aria-hidden="true">
          <span />
        </div>
        <p className="splash__status">{message}</p>
      </div>
      <p className="splash__legal">School-managed workspace · Secure HTTPS connection</p>
    </div>
  );
}
