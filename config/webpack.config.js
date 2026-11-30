const path = require('path')
const HtmlWebpackPlugin = require('html-webpack-plugin')
const CopyWebpackPlugin = require('copy-webpack-plugin')

const createVirtualEntryPlugin = require('./entry-plugin')

const rootPath = process.cwd()
const distPath = path.join(rootPath, 'dist')
const srcPath = path.join(rootPath, 'src')

const makeTsLoader = () => ({
  test: /\.(ts|tsx|js|jsx)$/,
  loader: 'ts-loader',
  exclude: /node_modules/,
})

// Content files resolve to their served path; JSON stays parsed data.
const makeAssetLoader = () => ({
  test: /\.(glb|gltf|png|jpe?g|webp|svg)$/i,
  include: ['assets', 'artifacts', 'characters'].map(dir => path.join(srcPath, dir)),
  loader: path.join(__dirname, 'asset-loader.js'),
})

const config = {
  entry: './entry.js',
  output: {
    filename: 'bundle.js',
    path: distPath,
    publicPath: '/',
  },
  plugins: [
    new HtmlWebpackPlugin({
      template: path.join(srcPath, 'index.html'),
      filename: 'index.html',
      scriptLoading: 'blocking',
      inject: false,
    }),
    new CopyWebpackPlugin({
      patterns: [
        {
          from: path.join(rootPath, 'external'),
          to: path.join(distPath, 'external'),
          noErrorOnMissing: true,
        },
        {
          from: path.join(srcPath, 'assets'),
          to: path.join(distPath, 'assets'),
          noErrorOnMissing: true,
        },
        {
          from: path.join(srcPath, 'styles/overlay.css'),
          to: path.join(distPath, 'overlay.css'),
          noErrorOnMissing: true,
        },
        {
          from: path.join(srcPath, 'styles/ReactApp.css'),
          to: path.join(distPath, 'ReactApp.css'),
          noErrorOnMissing: true,
        },
        // Artifact and character folders are served as-is; their JSON is bundled, so skip it.
        ...['artifacts', 'characters'].map(dir => ({
          from: path.join(srcPath, dir),
          to: path.join(distPath, dir),
          globOptions: {ignore: ['**/*.json', '**/*.md', '**/.DS_Store']},
          noErrorOnMissing: true,
        })),
      ],
    }),
    createVirtualEntryPlugin({
      srcDir: srcPath,
    }),
  ],
  resolve: {extensions: ['.ts', '.tsx', '.js', '.jsx']},
  module: {
    rules: [
      makeTsLoader(),
      makeAssetLoader(),
    ],
  },
  mode: 'production',
  context: srcPath,
  externals: {
    '@8thwall/ecs': 'window.ecs',
  },
  devServer: {
    open: false,
    compress: true,
    hot: true,
    liveReload: false,
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, PATCH, OPTIONS',
      'Access-Control-Allow-Headers': 'X-Requested-With, content-type, Authorization',
    },
    client: {
      overlay: {
        warnings: false,
        errors: true,
      },
    },
    allowedHosts: 'all'
  },
}

module.exports = config
