import { fireEvent, screen, within } from '@testing-library/react';
import { renderAt } from '../../../app/__test__/render-at';

function todosAndShowcaseHrefs(container: HTMLElement) {
  return within(container)
    .getAllByRole('link')
    .map((link) => link.getAttribute('href'))
    .filter((href) => href === '/todos' || href === '/showcase');
}

describe('showcase routes', () => {
  it('linksToTodosBeforeShowcase_onHomePageAndInNav', async () => {
    renderAt('/');
    const home = await screen.findByRole('region', { name: 'Home' });
    const nav = screen.getByRole('navigation', { name: 'Main' });

    expect(todosAndShowcaseHrefs(home)).toEqual(['/todos', '/showcase']);
    expect(todosAndShowcaseHrefs(nav)).toEqual(['/todos', '/showcase']);
  });

  it('showsShowcase_whenHomePageLinkClicked', async () => {
    const router = renderAt('/');
    const home = await screen.findByRole('region', { name: 'Home' });

    fireEvent.click(within(home).getByRole('link', { name: 'showcase' }));

    expect(
      await screen.findByRole('heading', { name: 'Showcase' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/showcase');
  });

  it('listsComponentPagesAlphabetically_onShowcasePage', async () => {
    renderAt('/showcase');
    const showcase = await screen.findByRole('region', { name: 'Showcase' });

    expect(
      within(showcase)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual(['Asset imports', 'Errors', 'Scroller']);
  });

  it('showsComponentPage_whenShowcaseLinkClicked', async () => {
    const router = renderAt('/showcase');
    const showcase = await screen.findByRole('region', { name: 'Showcase' });

    fireEvent.click(
      within(showcase).getByRole('link', { name: 'Asset imports' }),
    );

    expect(
      await screen.findByRole('region', { name: 'Resources' }),
    ).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/showcase/asset-imports');
  });

  describe('on the errors page', () => {
    beforeEach(() => {
      // React logs every caught render error; keep the test output clean.
      vi.spyOn(console, 'error').mockImplementation(() => {});
    });

    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('showsRouteErrorInLayout_whenThrowRouteErrorClicked', async () => {
      renderAt('/showcase/errors');

      fireEvent.click(
        await screen.findByRole('button', { name: 'Throw route error' }),
      );

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Demo error from the "Route error" card',
      );
      expect(
        screen.getByRole('navigation', { name: 'Main' }),
      ).toBeInTheDocument();
    });

    it('showsErrorDemosAgain_whenTryAgainClickedAfterRouteError', async () => {
      renderAt('/showcase/errors');

      fireEvent.click(
        await screen.findByRole('button', { name: 'Throw route error' }),
      );
      fireEvent.click(await screen.findByRole('button', { name: 'Try again' }));

      expect(
        await screen.findByRole('region', { name: 'Errors' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });
});
