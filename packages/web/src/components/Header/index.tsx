import React from 'react';
import LogoIcon from './assets/idea.svg'; // TODO: report for bad path
import './styles.css';
import { getEnvironmentVariables } from '../../config/environment';

export function Header({ title }: { title: string }): React.ReactNode {
  const handleClick: React.MouseEventHandler<HTMLHeadingElement> = (event) => {
    console.log('* Header click:', event);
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
    </header>
  );
}
