declare module "react-google-recaptcha-enterprise" {
  import * as React from "react";

  export interface ReCAPTCHAProps {
    sitekey: string;
    size?: "compact" | "normal" | "invisible";
    theme?: "light" | "dark";
    onChange?: (token: string | null) => void;
    onExpired?: () => void;
    onErrored?: () => void;
    className?: string;
  }

  export default class ReCAPTCHA extends React.Component<ReCAPTCHAProps> {
    execute(): void;
    executeAsync(): Promise<string>;
    reset(): void;
    getValue(): string | null;
  }
}
