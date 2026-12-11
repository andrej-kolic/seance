import React from 'react';
import { getLogger } from '@repo/commons';
import LogoIcon from './assets/idea.svg'; // TODO: report for bad path
import './styles.css';
import { getEnvironmentVariables } from '../../config/environment';

const log = getLogger('web:components:header');

interface HeaderProps {
  title: string;
  /** Shown at the header's right end, such as the network dropdown. */
  children?: React.ReactNode;
}

export function Header({ title, children }: HeaderProps): React.ReactNode {
  const handleClick: React.MouseEventHandler<HTMLHeadingElement> = (event) => {
    // demo: a click handler on the header title
    log.debug('title clicked', event);
  };

  const { APP_REACT_VERSION, BUILD_ENVIRONMENT } = getEnvironmentVariables();

  return (
    <header className="Header" data-testid="app-header">
      <img className="Header__logo" alt="Logo" src={LogoIcon} />
      {/* oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- demo click handler */}
      <div className="Header__title" onClick={handleClick}>
        {title}
        <span className="Header__version">
          v{APP_REACT_VERSION} - {BUILD_ENVIRONMENT}
        </span>
      </div>
      <div className="Header__actions">{children}</div>
    </header>
  );
}
