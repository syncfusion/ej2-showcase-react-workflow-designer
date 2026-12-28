import { useEffect } from 'react';
import { AiAssistOverlay } from '../services/ai-overlay';

/**
 * Dims the page while the designer's built-in AI Assist panel is open. `ready` becomes true once the designer has been
 * created, because the overlay observes the designer's own DOM. The page behind the panel is made inert.
 */
export function useAiOverlay(enabled: boolean, ready: boolean, getRoot: () => HTMLElement | null): void {
  useEffect(() => {
    const root = enabled && ready ? getRoot() : null;
    const studio = document.querySelector('.studio') as HTMLElement | null;
    if (!root || !studio) {
      return undefined;
    }
    const background = [document.querySelector('.app-header'), document.querySelector('.app-main'), document.querySelector('.actionbar')]
      .filter((n): n is HTMLElement => !!n);
    const overlay = new AiAssistOverlay(root, studio, background);
    return () => overlay.dispose();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ready]);
}
