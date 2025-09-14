import os
import logging
from web3 import Web3
from web3.middleware import ExtraDataToPOAMiddleware
import json

logger = logging.getLogger(__name__)

class BlockchainService:
    def __init__(self):
        self.infura_url = os.getenv('INFURA_URL', 'https://sepolia.infura.io/v3/your-project-id')
        self.private_key = os.getenv('PRIVATE_KEY', '')
        self.contract_address = os.getenv('CONTRACT_ADDRESS', '')
        
        self.w3 = Web3(Web3.HTTPProvider(self.infura_url))
        
        self.w3.middleware_onion.inject(ExtraDataToPOAMiddleware, layer=0)
        
        self.contract_abi = [
            {
                "inputs": [{"name": "hash", "type": "bytes32"}],
                "name": "storeHash",
                "outputs": [],
                "stateMutability": "nonpayable",
                "type": "function"
            },
            {
                "inputs": [{"name": "hash", "type": "bytes32"}],
                "name": "hashExists",
                "outputs": [{"name": "", "type": "bool"}],
                "stateMutability": "view",
                "type": "function"
            },
            {
                "inputs": [{"name": "", "type": "bytes32"}],
                "name": "storedHashes",
                "outputs": [{"name": "", "type": "bool"}],
                "stateMutability": "view",
                "type": "function"
            }
        ]
        
        if self.private_key:
            self.account = self.w3.eth.account.from_key(self.private_key)
        else:
            self.account = None
            logger.warning("No private key provided - blockchain operations will be simulated")

    def is_connected(self):
        """Check if connected to Ethereum network"""
        try:
            return self.w3.is_connected()
        except Exception as e:
            logger.error(f"Connection check failed: {e}")
            return False

    def get_balance(self):
        """Get account balance in ETH"""
        if not self.account:
            return 0
        try:
            balance_wei = self.w3.eth.get_balance(self.account.address)
            return self.w3.from_wei(balance_wei, 'ether')
        except Exception as e:
            logger.error(f"Failed to get balance: {e}")
            return 0

    def store_hash_on_blockchain(self, file_hash):
        """Store certificate hash on blockchain"""
        try:
            if not self.account or not self.contract_address:
                logger.warning("Simulating blockchain storage - no account or contract configured")
                return {
                    'transaction_hash': f"0x{'0' * 64}",
                    'block_number': 12345678,
                    'gas_used': 21000,
                    'status': 'confirmed'
                }

            hash_bytes = bytes.fromhex(file_hash)
            
            contract = self.w3.eth.contract(
                address=Web3.to_checksum_address(self.contract_address),
                abi=self.contract_abi
            )
            
            nonce = self.w3.eth.get_transaction_count(self.account.address)
            
            transaction = contract.functions.storeHash(hash_bytes).build_transaction({
                'from': self.account.address,
                'nonce': nonce,
                'gas': 100000,
                'gasPrice': self.w3.to_wei('20', 'gwei'),
            })
            
            signed_txn = self.account.sign_transaction(transaction)
            
            tx_hash = self.w3.eth.send_raw_transaction(signed_txn.rawTransaction)
            
            tx_receipt = self.w3.eth.wait_for_transaction_receipt(tx_hash, timeout=300)
            
            return {
                'transaction_hash': tx_receipt['transactionHash'].hex(),
                'block_number': tx_receipt['blockNumber'],
                'gas_used': tx_receipt['gasUsed'],
                'status': 'confirmed' if tx_receipt['status'] == 1 else 'failed'
            }
            
        except Exception as e:
            logger.error(f"Failed to store hash on blockchain: {e}")
            return {
                'transaction_hash': None,
                'block_number': None,
                'gas_used': None,
                'status': 'failed',
                'error': str(e)
            }

    def verify_hash_on_blockchain(self, file_hash):
        """Verify if hash exists on blockchain"""
        try:
            if not self.contract_address:
                logger.warning("Simulating blockchain verification - no contract configured")
                return True
            
            hash_bytes = bytes.fromhex(file_hash)
            
            contract = self.w3.eth.contract(
                address=Web3.to_checksum_address(self.contract_address),
                abi=self.contract_abi
            )
            
            exists = contract.functions.hashExists(hash_bytes).call()
            
            return exists
            
        except Exception as e:
            logger.error(f"Failed to verify hash on blockchain: {e}")
            return False

    def get_network_info(self):
        """Get current network information"""
        try:
            if not self.is_connected():
                return {'connected': False}
            
            chain_id = self.w3.eth.chain_id
            latest_block = self.w3.eth.get_block('latest')
            
            return {
                'connected': True,
                'chain_id': chain_id,
                'latest_block': latest_block['number'],
                'account': self.account.address if self.account else None,
                'balance': float(self.get_balance())
            }
        except Exception as e:
            logger.error(f"Failed to get network info: {e}")
            return {'connected': False, 'error': str(e)}

blockchain_service = BlockchainService()
