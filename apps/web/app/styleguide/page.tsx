import type { Metadata } from "next";
import { StyleguideDemo } from "./styleguide-demo";

export const metadata: Metadata = {
  title: "Styleguide",
  description: "Every TensorDojo UI primitive in one place.",
};

export default function StyleguidePage() {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-extrabold tracking-[-0.03em]">Styleguide</h1>
      <p className="mt-2 max-w-2xl text-fg-muted">
        The design tokens and components the app is built from. Flip the theme in the header to
        check both palettes.
      </p>
      <StyleguideDemo />
    </div>
  );
}
