/* Loads the page's classic scripts into Node so the solver can be tested without a browser. */
const fs = require('fs'), path = require('path'), vm = require('vm');
const folder = path.join(__dirname, '..', 'index_files');
module.exports = (...names) => {
  for (const name of names) vm.runInThisContext(fs.readFileSync(path.join(folder, name + '.js'), 'utf8'), { filename: name + '.js' });
  return vm.runInThisContext('Tunnel');
};
