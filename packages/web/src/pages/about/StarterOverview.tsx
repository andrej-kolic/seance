import { useId } from 'react';
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@repo/ui/shadcn/card';
import {
  Bot,
  Cloud,
  Layers,
  Package,
  Share2,
  ShieldCheck,
  type LucideIcon,
} from 'lucide-react';

interface Feature {
  icon: LucideIcon;
  title: string;
  text: string;
}

// Shortened from "Why this starter" in the root README.md: change both.
const features: Feature[] = [
  {
    icon: Package,
    title: 'Bundler-independent',
    text: 'One app on Vite, Rspack or esbuild. Switch with one setting.',
  },
  {
    icon: Layers,
    title: 'Ready-made stack',
    text: 'React 19, Tailwind CSS, shadcn/ui, TanStack Router and Query, Zustand and Zod.',
  },
  {
    icon: Share2,
    title: 'Shared logic',
    text: 'API calls, models and stores live in one package, ready to reuse in a mobile app, CLI or MCP server.',
  },
  {
    icon: Bot,
    title: 'Built for coding agents',
    text: 'Rules, skills and browser tools, so an agent can check its work in the running app.',
  },
  {
    icon: ShieldCheck,
    title: 'Tested on every bundler',
    text: 'Every pull request runs E2E tests and bundle size checks on all three.',
  },
  {
    icon: Cloud,
    title: 'AWS or Netlify',
    text: 'After a one-time setup, deploy with one command or from GitHub.',
  },
];

/**
 * The template Séance is made from: what it is, and one card per main feature.
 */
export function StarterOverview() {
  const headingId = useId();

  return (
    <section className="space-y-8 pt-10" aria-labelledby={headingId}>
      <div className="flex flex-col items-center gap-4 text-center">
        <h2 id={headingId} className="text-2xl font-bold text-balance">
          <a href="https://github.com/andrej-kolic/turborepo-react-starter">
            Turborepo React starter
          </a>
        </h2>
        <p className="max-w-xl text-lg text-balance text-foreground/75">
          Séance is made from this template. Start with a working React app:{' '}
          <span className="whitespace-nowrap">bundler-independent</span>, tested
          in CI and ready to deploy.
        </p>
      </div>

      <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {features.map(({ icon: Icon, title, text }) => (
          <li key={title}>
            <Card className="h-full">
              <CardHeader>
                <Icon
                  className="mb-2 size-5 text-muted-foreground"
                  aria-hidden
                />
                <CardTitle>
                  <h3>{title}</h3>
                </CardTitle>
                <CardDescription>{text}</CardDescription>
              </CardHeader>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  );
}
