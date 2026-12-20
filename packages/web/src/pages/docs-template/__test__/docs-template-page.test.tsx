import { screen, within } from '@testing-library/react';
import { renderAt } from '../../../app/__test__/render-at';

describe('/docs/template', () => {
  it('linksEachCardTitle_toItsSectionOfFeaturesMd', async () => {
    renderAt('/docs/template');
    const page = await screen.findByRole('region', { name: 'Template' });
    const links = within(page)
      .getAllByRole('heading', { level: 2 })
      .map((heading) => {
        const link = within(heading).getByRole('link');
        return [link.textContent, link.getAttribute('href')];
      });

    const features =
      'https://github.com/andrej-kolic/turborepo-react-starter/blob/main/docs/template/features.md';
    expect(links).toEqual([
      [
        'Bundler-independent',
        `${features}#share-code-across-bundlers-and-clients`,
      ],
      ['Ready-made stack', `${features}#build-the-app`],
      ['Shared logic', `${features}#share-code-across-bundlers-and-clients`],
      ['Built for coding agents', `${features}#work-with-coding-agents`],
      ['Tested on every bundler', `${features}#test-it`],
      ['AWS or Netlify', `${features}#ship-and-monitor-it`],
    ]);
  });
});
