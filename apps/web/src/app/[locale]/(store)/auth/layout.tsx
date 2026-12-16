import { FabricBackdrop } from '@/components/three/FabricBackdrop';

/** Sign-in and sign-up: a paper label laid on the satin. */
export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative isolate grid min-h-[calc(100svh-5rem)] place-items-center bg-forest px-4 py-12">
      <div className="absolute inset-0 -z-10 overflow-hidden">
        <FabricBackdrop />
      </div>
      <div className="foil-inset w-full max-w-lg rounded-3xl bg-ivory px-7 py-11 shadow-satin sm:px-14 sm:py-14">
        {/* Above the gold line, which is drawn over the card */}
        <div className="relative z-10">{children}</div>
      </div>
    </div>
  );
}
