'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {editingMenu,editingContext}=require('../desktop/edit-menu.cjs');
test('native system Edit menu is present for Cmd/Ctrl editing shortcuts',()=>{
 assert.equal(editingMenu().role,'editMenu');
});
test('native editable-field context menu offers paste without direct clipboard access',()=>{
 assert.equal(editingContext({isEditable:false}),null);
 const menu=editingContext({isEditable:true,editFlags:{canCopy:false,canCut:false,canPaste:true,canSelectAll:true}});
 assert.deepEqual(menu.filter(i=>i.role).map(i=>[i.role,i.enabled]),[['cut',false],['copy',false],['paste',true],['selectAll',true]]);
});
