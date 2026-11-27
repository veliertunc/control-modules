import { SlaveModule } from "../lib/slave"

/** Slave I/O module, 24 universal inputs (DI / 0-24 V / 4-20 mA), 1x CAN FD. */
export default () => <SlaveModule channels={24} />
