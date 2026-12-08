import { describe, expect, it } from 'vitest';
import { APP, WORKFLOW_STEPS, stageForPath } from './app';

describe('identity contract', () => {
  it('sections reconcile to core + extended', () => {
    expect(APP.sections).toBe(APP.coreModules + APP.extendedModules);
  });

  it('version is locked to the release', () => {
    expect(APP.version).toBe('2026.4.1');
  });
});

describe('stageForPath', () => {
  it.each([
    ['/run', 'analyze'],
    ['/run/new', 'analyze'],
    ['/runs', 'evidence'],
    ['/runs/abc', 'evidence'],
    ['/modules', 'evidence'],
    ['/ai-visibility', 'evidence'],
    ['/actions', 'act'],
    ['/reports', 'report'],
    ['/deliverables', 'report'],
  ])('%s maps to %s', (path, stage) => {
    expect(stageForPath(path)).toBe(stage);
  });

  it('returns null for unmapped routes', () => {
    expect(stageForPath('/settings')).toBeNull();
    expect(stageForPath('/')).toBeNull();
  });

  it('tolerates trailing slashes', () => {
    expect(stageForPath('/actions/')).toBe('act');
  });

  it('every workflow step has a non-empty match list', () => {
    for (const step of WORKFLOW_STEPS) {
      expect(step.match.length).toBeGreaterThan(0);
    }
  });
});
