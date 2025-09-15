import { ethers } from "hardhat"
import * as dotenv from "dotenv"
import { BaseToken__factory } from "../typechain"
import { PythOnlyPriceFeedDispatcher__factory, PythPriceFeed__factory } from "../typechain/perp-oracle"

dotenv.config()

async function main() {
    const dispatcherAddress = process.env.PYTH_DISPATCHER_ADDRESS
    const pythPriceFeedAddress = process.env.PYTH_PRICE_FEED_ADDRESS
    const twapInterval = Number(process.env.PYTH_TWAP_INTERVAL || 120)

    if (!dispatcherAddress || !ethers.utils.isAddress(dispatcherAddress)) {
        throw new Error("Missing or invalid PYTH_DISPATCHER_ADDRESS")
    }
    if (!pythPriceFeedAddress || !ethers.utils.isAddress(pythPriceFeedAddress)) {
        throw new Error("Missing or invalid PYTH_PRICE_FEED_ADDRESS")
    }

    const [signer] = await ethers.getSigners()
    console.log("Signer:", signer.address)
    console.log("Dispatcher:", dispatcherAddress)
    console.log("PythPriceFeed:", pythPriceFeedAddress)

    const dispatcher = PythOnlyPriceFeedDispatcher__factory.connect(dispatcherAddress, signer)
    const pyth = PythPriceFeed__factory.connect(pythPriceFeedAddress, signer)

    const dispatcherDecimals = await dispatcher.decimals()
    console.log("Dispatcher decimals:", dispatcherDecimals)
    if (dispatcherDecimals !== 18) {
        throw new Error("Dispatcher decimals must be 18 for VAMM compatibility")
    }

    console.log("\nDeploying BaseToken ...")
    const baseToken = await new BaseToken__factory(signer).deploy()
    await baseToken.deployed()
    console.log("BaseToken:", baseToken.address)

    console.log("Initializing BaseToken ...")
    const initTx = await baseToken.initialize("Tesla Perp", "TESLA-PERP", dispatcher.address)
    await initTx.wait()
    console.log("Initialized")

    console.log("\nChecking spot index price path ...")
    const dPrice0 = await dispatcher.getDispatchedPrice(0)
    const pPrice0 = await pyth.getPrice(0)
    const bPrice0 = await baseToken.getIndexPrice(0)
    console.log("dispatcher.getDispatchedPrice(0):", dPrice0.toString())
    console.log("pyth.getPrice(0):", pPrice0.toString())
    console.log("base.getIndexPrice(0):", bPrice0.toString())

    if (dPrice0.isZero() || pPrice0.isZero() || bPrice0.isZero()) {
        throw new Error("Zero price detected; ensure Hermes update was applied")
    }
    if (!dPrice0.eq(pPrice0)) {
        throw new Error("Dispatcher and Pyth mismatch for spot price")
    }
    if (!bPrice0.eq(dPrice0)) {
        throw new Error("BaseToken index price must match dispatcher spot price")
    }

    console.log("\nCaching TWAP via BaseToken.cacheTwap ...")
    const cacheTx = await baseToken.cacheTwap(twapInterval)
    await cacheTx.wait()
    console.log("Cached TWAP interval:", twapInterval)

    const dPriceTwap = await dispatcher.getDispatchedPrice(twapInterval)
    const pPriceTwap = await pyth.getPrice(twapInterval)
    const bPriceTwap = await baseToken.getIndexPrice(twapInterval)
    console.log(`dispatcher.getDispatchedPrice(${twapInterval}):`, dPriceTwap.toString())
    console.log(`pyth.getPrice(${twapInterval}):`, pPriceTwap.toString())
    console.log(`base.getIndexPrice(${twapInterval}):`, bPriceTwap.toString())

    if (dPriceTwap.isZero() || pPriceTwap.isZero() || bPriceTwap.isZero()) {
        throw new Error("Zero TWAP price detected; ensure price was updated and interval is valid")
    }
    if (!dPriceTwap.eq(pPriceTwap)) {
        throw new Error("Dispatcher and Pyth mismatch for TWAP price")
    }
    if (!bPriceTwap.eq(dPriceTwap)) {
        throw new Error("BaseToken index price must match dispatcher TWAP price")
    }

    console.log("\n✅ VAMM BaseToken integration with Pyth dispatcher validated")
}

main().catch(err => {
    console.error(err)
    process.exit(1)
})
