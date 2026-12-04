'use strict';

const { generate: generateHeader } = require('./build-site-header');
const { generate: generateFooter } = require('./build-site-footer');

function renderSiteLayout(file, html) {
  return generateFooter(file, generateHeader(file, html));
}

module.exports = { renderSiteLayout };
