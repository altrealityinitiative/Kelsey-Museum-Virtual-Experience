import {imageTargetData} from "../content/registry";

// One image target per artifact folder (src/artifacts/<Key>/target/).
const onxrloaded = () => {
  XR8.XrController.configure({imageTargetData});
};

window.XR8 ? onxrloaded() : window.addEventListener("xrloaded", onxrloaded);
