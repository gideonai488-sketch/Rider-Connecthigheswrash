const React = require('react');
const { View, Text } = require('react-native');

function MapView({ style, children }) {
  return React.createElement(View, { style: [{ backgroundColor: '#0D0E1A', alignItems: 'center', justifyContent: 'center' }, style] },
    React.createElement(Text, { style: { color: '#7B7E99' } }, 'Map (native only)'),
    children
  );
}

function Marker() { return null; }
function Polyline() { return null; }
function Circle() { return null; }
function Callout() { return null; }

module.exports = MapView;
module.exports.default = MapView;
module.exports.Marker = Marker;
module.exports.Polyline = Polyline;
module.exports.Circle = Circle;
module.exports.Callout = Callout;
