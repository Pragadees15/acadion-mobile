const React = require('react');
module.exports = ({name, size = 16, color = 'black'}) =>
  React.createElement('Icon', {name, size, color});


