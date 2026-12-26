const path = require('path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const monorepoRootNodeModules = path.resolve(projectRoot, '../../node_modules');
const escapedRootNodeModules = monorepoRootNodeModules.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const config = getDefaultConfig(projectRoot);

// 패키지의 node_modules(중첩 node_modules 포함)는 정상 해석하고,
// 모노레포 루트 node_modules(다른 React/RN 버전)는 차단한다.
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];
config.resolver.blockList = [new RegExp(`^${escapedRootNodeModules}(?:[\\\\/].*)?$`)];

module.exports = config;
