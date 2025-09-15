import { ethers } from "hardhat"

async function main() {
    console.log("=== Testing VAMM Oracle Integration ===")

    const [signer] = await ethers.getSigners()
    console.log("Account:", signer.address)

    console.log("\n1. Testing typechain imports...")

    try {
        // Test that we can import the Pyth contracts from the oracle package
        const { PythOnlyPriceFeedDispatcher__factory, PythPriceFeed__factory, IPriceFeedDispatcher__factory } =
            await import("../typechain/perp-oracle")

        console.log("✅ PythOnlyPriceFeedDispatcher__factory imported")
        console.log("✅ PythPriceFeed__factory imported")
        console.log("✅ IPriceFeedDispatcher__factory imported")

        console.log("\n2. Testing contract factory creation...")

        // Test creating contract factories
        const pythPriceFeedFactory = new PythPriceFeed__factory(signer)
        const dispatcherFactory = new PythOnlyPriceFeedDispatcher__factory(signer)

        console.log("✅ PythPriceFeed factory created")
        console.log("✅ PythOnlyPriceFeedDispatcher factory created")

        console.log("\n3. Testing contract interface connection...")

        // Test connecting to the deployed contracts on OP Sepolia
        const pythPriceFeedAddress = "0x6226889A6f1fe8dA813924c0f92171FAaE1567C0"
        const dispatcherAddress = "0xD5C29952D6b76FacD49f90a5Cfe54143eCA158d6"

        const pythPriceFeed = pythPriceFeedFactory.attach(pythPriceFeedAddress)
        const dispatcher = dispatcherFactory.attach(dispatcherAddress)

        // Test basic contract calls
        const pythDecimals = await pythPriceFeed.decimals()
        const dispatcherDecimals = await dispatcher.decimals()

        console.log("✅ PythPriceFeed decimals:", pythDecimals.toString())
        console.log("✅ Dispatcher decimals:", dispatcherDecimals.toString())

        // Test the critical getDispatchedPrice method
        const price = await dispatcher.getDispatchedPrice(0)
        console.log("✅ getDispatchedPrice(0):", price.toString())

        console.log("\n4. Testing BaseToken import...")

        // Test that BaseToken can be imported (this is what will use the dispatcher)
        const { BaseToken__factory } = await import("../typechain")
        console.log("✅ BaseToken__factory imported")

        console.log("\n🎉 SUCCESS: VAMM Oracle Integration Ready!")
        console.log("✅ All typechain imports working")
        console.log("✅ Contract factories created successfully")
        console.log("✅ Deployed contracts accessible")
        console.log("✅ BaseToken can access oracle interfaces")
    } catch (error) {
        console.error("❌ Integration test failed:", error.message)
        throw error
    }
}

main()
    .then(() => {
        console.log("\n✅ VAMM Oracle integration test completed!")
        process.exit(0)
    })
    .catch(error => {
        console.error("❌ Test failed:", error)
        process.exit(1)
    })
