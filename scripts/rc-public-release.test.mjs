import assert from 'node:assert/strict';
import { test } from 'node:test';
import { verifyPublicFiles } from './build-rc-public-release.mjs';

test('the publish directory contains all three original production files on their exact paths', () => {
  assert(process.env.RC_PUBLISH, 'Set RC_PUBLISH to the publish directory under test');
  verifyPublicFiles(process.env.RC_PUBLISH);
});
