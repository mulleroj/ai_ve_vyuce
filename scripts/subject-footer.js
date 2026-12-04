'use strict';
// Compatibility entry point: shared source of truth for all public pages.
const {footer}=require('./build-site-footer');
module.exports={buildSubjectFooter:()=>footer('index.html')};
