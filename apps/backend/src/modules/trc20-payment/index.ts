import { ModuleProvider, Modules } from "@medusajs/framework/utils";
import Trc20PaymentProviderService from "./service";

export default ModuleProvider(Modules.PAYMENT, {
  services: [Trc20PaymentProviderService],
});
