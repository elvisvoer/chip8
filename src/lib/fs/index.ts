import {
  Dir,
  Dirent,
  FileHandle,
  FileSystem,
  FSWatcher,
  ReadStream,
  Stats,
  WriteStream,
} from "./file-system";
import type { FsBackend } from "./backend-contract";
import { MountBackend } from "./mount-backend";
import {
  StaticFsBackend,
  type StaticFsFetcher,
  type StaticFsManifest,
} from "./static-backend";

export {
  Dir,
  Dirent,
  FileReadStream,
  FileSystem,
  FileWriteStream,
  FileHandle,
  FSWatcher,
  FsEventEmitter,
  ReadStream,
  Stats,
  WriteStream,
  type Callback,
  type CpOptions,
  type Encoding,
  type FileData,
  type GlobOptions,
  type DisposableDirectory,
  type FsPromises,
  type MkdirOptions,
  type OpenDirOptions,
  type ReadOptions,
  type ReaddirOptions,
  type RmOptions,
  type StatFs,
  type StreamOptions,
  type WatchFileOptions,
  type WatchOptions,
  type WriteOptions,
} from "./file-system";
export {
  FsError,
  type BackendDirent,
  type BackendFsStats,
  type BackendStats,
  type EntryKind,
  type FsBackend,
} from "./backend-contract";
export { InMemoryFsBackend } from "./in-memory-backend";
export { IndexedDbFsBackend } from "./indexeddb-backend";
export { MountBackend } from "./mount-backend";
export {
  StaticFsBackend,
  type StaticFsFetcher,
  type StaticFsManifest,
} from "./static-backend";

const rootBackend = new MountBackend();
const instance = new FileSystem(rootBackend);
export const fs = Object.assign(instance, {
  Dir,
  Dirent,
  FileHandle,
  FileReadStream: ReadStream,
  FileWriteStream: WriteStream,
  FSWatcher,
  ReadStream,
  Stats,
  WriteStream,
  realpath: Object.assign(instance.realpath.bind(instance), {
    native: instance.realpath.bind(instance),
  }),
  realpathSync: Object.assign(instance.realpathSync.bind(instance), {
    native: instance.realpathSync.bind(instance),
  }),
});
export const promises = fs.promises;
export const constants = fs.constants;
export const createFileSystem = (backend?: FsBackend): FileSystem =>
  new FileSystem(backend);
export const createStaticFileSystem = async (
  manifest: StaticFsManifest,
  fetcher?: StaticFsFetcher,
): Promise<FileSystem> =>
  new FileSystem(await StaticFsBackend.create(manifest, fetcher));

export const mount = (mountPoint: string, backend: FsBackend): void =>
  rootBackend.mount(mountPoint, backend);
export const unmount = (mountPoint: string): void =>
  rootBackend.unmount(mountPoint);

export const access = fs.access.bind(fs);
export const accessSync = fs.accessSync.bind(fs);
export const appendFile = fs.appendFile.bind(fs);
export const appendFileSync = fs.appendFileSync.bind(fs);
export const chmod = fs.chmod.bind(fs);
export const chmodSync = fs.chmodSync.bind(fs);
export const chown = fs.chown.bind(fs);
export const chownSync = fs.chownSync.bind(fs);
export const close = fs.close.bind(fs);
export const closeSync = fs.closeSync.bind(fs);
export const copyFile = fs.copyFile.bind(fs);
export const copyFileSync = fs.copyFileSync.bind(fs);
export const cp = fs.cp.bind(fs);
export const cpSync = fs.cpSync.bind(fs);
export const createReadStream = fs.createReadStream.bind(fs);
export const createWriteStream = fs.createWriteStream.bind(fs);
export const glob = fs.glob.bind(fs);
export const globSync = fs.globSync.bind(fs);
export const exists = fs.exists.bind(fs);
export const existsSync = fs.existsSync.bind(fs);
export const fchmod = fs.fchmod.bind(fs);
export const fchmodSync = fs.fchmodSync.bind(fs);
export const fchown = fs.fchown.bind(fs);
export const fchownSync = fs.fchownSync.bind(fs);
export const fdatasync = fs.fdatasync.bind(fs);
export const fdatasyncSync = fs.fdatasyncSync.bind(fs);
export const fstat = fs.fstat.bind(fs);
export const fstatSync = fs.fstatSync.bind(fs);
export const fsync = fs.fsync.bind(fs);
export const fsyncSync = fs.fsyncSync.bind(fs);
export const ftruncate = fs.ftruncate.bind(fs);
export const ftruncateSync = fs.ftruncateSync.bind(fs);
export const futimes = fs.futimes.bind(fs);
export const futimesSync = fs.futimesSync.bind(fs);
export const link = fs.link.bind(fs);
export const linkSync = fs.linkSync.bind(fs);
export const lchmod = fs.lchmod.bind(fs);
export const lchmodSync = fs.lchmodSync.bind(fs);
export const lchown = fs.lchown.bind(fs);
export const lchownSync = fs.lchownSync.bind(fs);
export const lstat = fs.lstat.bind(fs);
export const lstatSync = fs.lstatSync.bind(fs);
export const lutimes = fs.lutimes.bind(fs);
export const lutimesSync = fs.lutimesSync.bind(fs);
export const mkdir = fs.mkdir.bind(fs);
export const mkdirSync = fs.mkdirSync.bind(fs);
export const mkdtemp = fs.mkdtemp.bind(fs);
export const mkdtempDisposableSync = fs.mkdtempDisposableSync.bind(fs);
export const mkdtempSync = fs.mkdtempSync.bind(fs);
export const open = fs.open.bind(fs);
export const openAsBlob = fs.openAsBlob.bind(fs);
export const openAsBlobSync = fs.openAsBlobSync.bind(fs);
export const openSync = fs.openSync.bind(fs);
export const opendir = fs.opendir.bind(fs);
export const opendirSync = fs.opendirSync.bind(fs);
export const read = fs.read.bind(fs);
export const readFile = fs.readFile.bind(fs);
export const readFileSync = fs.readFileSync.bind(fs);
export const readlink = fs.readlink.bind(fs);
export const readlinkSync = fs.readlinkSync.bind(fs);
export const readdir = fs.readdir.bind(fs);
export const readdirSync = fs.readdirSync.bind(fs);
export const readSync = fs.readSync.bind(fs);
export const readv = fs.readv.bind(fs);
export const readvSync = fs.readvSync.bind(fs);
export const realpath = fs.realpath;
export const realpathSync = fs.realpathSync;
export const rename = fs.rename.bind(fs);
export const renameSync = fs.renameSync.bind(fs);
export const rm = fs.rm.bind(fs);
export const rmSync = fs.rmSync.bind(fs);
export const rmdir = fs.rmdir.bind(fs);
export const rmdirSync = fs.rmdirSync.bind(fs);
export const stat = fs.stat.bind(fs);
export const statSync = fs.statSync.bind(fs);
export const statfs = fs.statfs.bind(fs);
export const statfsSync = fs.statfsSync.bind(fs);
export const symlink = fs.symlink.bind(fs);
export const symlinkSync = fs.symlinkSync.bind(fs);
export const truncate = fs.truncate.bind(fs);
export const truncateSync = fs.truncateSync.bind(fs);
export const unlink = fs.unlink.bind(fs);
export const unlinkSync = fs.unlinkSync.bind(fs);
export const unwatchFile = fs.unwatchFile.bind(fs);
export const utimes = fs.utimes.bind(fs);
export const utimesSync = fs.utimesSync.bind(fs);
export const watch = fs.watch.bind(fs);
export const watchFile = fs.watchFile.bind(fs);
export const write = fs.write.bind(fs);
export const writeFile = fs.writeFile.bind(fs);
export const writeFileSync = fs.writeFileSync.bind(fs);
export const writeSync = fs.writeSync.bind(fs);
export const writev = fs.writev.bind(fs);
export const writevSync = fs.writevSync.bind(fs);

export default fs;
