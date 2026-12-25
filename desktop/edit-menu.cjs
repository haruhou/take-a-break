'use strict';
// Use Electron's built-in editing roles so they act on the focused field,
// rather than exposing the clipboard to the remotely hosted renderer.
function editingMenu(){return {role:'editMenu'};}
function editingContext(params){
 if(!params.isEditable)return null;
 const flags=params.editFlags;
 return [
  {role:'cut',enabled:flags.canCut},
  {role:'copy',enabled:flags.canCopy},
  {role:'paste',enabled:flags.canPaste},
  {type:'separator'},
  {role:'selectAll',enabled:flags.canSelectAll},
 ];
}
module.exports={editingMenu,editingContext};
