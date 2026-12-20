/**
 * @vitest-environment-options {"url": "https://seance-staging.andrejkolic.com/docs/environments"}
 */
import { render, screen } from '@testing-library/react';
import { EnvironmentsPage } from '..';

describe('/docs/environments on a deployment', () => {
  it('marksOnlyTheDeploymentServingThePage_asThisSite', () => {
    render(<EnvironmentsPage />);

    const marks = screen.getAllByText('← this site');
    expect(marks).toHaveLength(1);
    expect(marks[0]?.closest('tr')).toHaveTextContent(/^staging/);
  });
});
