import React from 'react';
import { TOY_CATALOG, type ToyDescriptor } from '../data/toys';
import { ToyThumbnail } from './ToyThumbnail';

interface CollectionViewProps {
  darkMode: boolean;
  reducedMotion: boolean;
  onToggleTheme: () => void;
  onSelectToy: (toy: ToyDescriptor) => void;
}

export const CollectionView: React.FC<CollectionViewProps> = ({
  darkMode,
  reducedMotion,
  onToggleTheme,
  onSelectToy,
}) => {
  return (
    <div className={`collection-page ${darkMode ? 'is-dark' : ''}`}>
      <header className="collection-header">
        <h1 className="collection-title">BUU GYM</h1>
        <p className="collection-subtitle">INTERACTIVE TOYS</p>
      </header>

      <section className="collection-grid" aria-label="Interactive Buu figurine experiments">
        {TOY_CATALOG.map((toy) => (
          <ToyThumbnail
            key={toy.id}
            toy={toy}
            reducedMotion={reducedMotion}
            onSelect={onSelectToy}
          />
        ))}
      </section>

      <footer className="collection-footer">
        <p className="collection-whisper">A COLLECTION OF LITTLE EXPERIMENTS</p>
      </footer>

      <button
        type="button"
        className="theme-toggle-btn"
        aria-label={darkMode ? 'Switch to light canvas' : 'Switch to dark canvas'}
        aria-pressed={darkMode}
        onClick={onToggleTheme}
        title="Toggle theme"
      >
        <span className="theme-half-circle" aria-hidden="true" />
      </button>
    </div>
  );
};
