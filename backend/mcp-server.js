import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

// Import models
import User from './models/User.js';
import Folder from './models/Folder.js';
import Image from './models/Image.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '.env') });

// Connect to MongoDB
const mongoUri = process.env.MONGODB_URI || 'mongodb://localhost:27017/dobby';
mongoose.connect(mongoUri)
  .then(() => {
    // We send this to stderr so it doesn't corrupt the JSON-RPC stdout channel
    console.error('MCP Server connected to MongoDB successfully.');
  })
  .catch((err) => {
    console.error('MCP Server failed to connect to MongoDB:', err.message);
  });

// Simple mime-type resolver helper since we might not have external mime library installed
const getMimeType = (filePath) => {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.gif': return 'image/gif';
    case '.webp': return 'image/webp';
    case '.svg': return 'image/svg+xml';
    default: return 'image/jpeg'; // Fallback
  }
};

// Helper to get active user (checks active session or falls back to first registered user)
const getActiveUser = async () => {
  try {
    // Check local session file
    const paths = [
      path.join(process.cwd(), '.mcp-session.json'),
      path.join(process.cwd(), 'backend', '.mcp-session.json'),
      path.join(process.cwd(), '..', '.mcp-session.json')
    ];
    
    let userId = null;
    for (const p of paths) {
      if (fs.existsSync(p)) {
        try {
          const session = JSON.parse(fs.readFileSync(p, 'utf-8'));
          if (session && session.userId) {
            userId = session.userId;
            break;
          }
        } catch (err) {
          // Ignore
        }
      }
    }

    if (userId) {
      const user = await User.findById(userId);
      if (user) {
        return user;
      }
    }

    // Fallback: return the first user in the DB
    const firstUser = await User.findOne();
    if (firstUser) {
      return firstUser;
    }

    throw new Error('No user accounts found in the database. Please register a user on the web app first.');
  } catch (err) {
    throw new Error(`Authentication error: ${err.message}`);
  }
};

// Helper to format bytes to human readable format
const formatSize = (bytes) => {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Create the MCP Server
const server = new Server(
  {
    name: 'dobby-mcp-server',
    version: '1.0.0',
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

// Define tools
server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: 'list_files_and_folders',
        description: 'Lists all folders and images in a beautiful directory tree structure, including recursively calculated sizes.',
        inputSchema: {
          type: 'object',
          properties: {},
        },
      },
      {
        name: 'create_folder',
        description: 'Creates a new folder in the Dobby drive, optionally inside an existing parent folder.',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: 'The name of the new folder to create.',
            },
            parentFolderName: {
              type: 'string',
              description: 'Optional name of the parent folder inside which to create this folder.',
            },
          },
          required: ['name'],
        },
      },
      {
        name: 'upload_image',
        description: 'Uploads a local image file from the host machine into a specific folder in the Dobby database.',
        inputSchema: {
          type: 'object',
          properties: {
            name: {
              type: 'string',
              description: 'The display name for the image in Dobby.',
            },
            imagePath: {
              type: 'string',
              description: 'The absolute local file path of the image on your computer (e.g. C:\\Users\\Name\\Pictures\\logo.png).',
            },
            folderName: {
              type: 'string',
              description: 'Optional name of the folder where the image should be uploaded. If omitted, uploads to root.',
            },
          },
          required: ['name', 'imagePath'],
        },
      },
    ],
  };
});

// Handle tool executions
server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const { name, arguments: args } = request.params;

  try {
    const user = await getActiveUser();
    
    if (name === 'list_files_and_folders') {
      const folders = await Folder.find({ user: user._id }).lean();
      const images = await Image.find({ user: user._id }).select('_id name size folder createdAt').lean();

      // Recursive size calculations
      const folderSizes = new Map();
      const getFolderSize = (folderId) => {
        const folderIdStr = folderId.toString();
        if (folderSizes.has(folderIdStr)) {
          return folderSizes.get(folderIdStr);
        }

        const directImageSize = images
          .filter(img => img.folder && img.folder.toString() === folderIdStr)
          .reduce((sum, img) => sum + img.size, 0);

        const subfolderSize = folders
          .filter(f => f.parent && f.parent.toString() === folderIdStr)
          .reduce((sum, f) => sum + getFolderSize(f._id), 0);

        const total = directImageSize + subfolderSize;
        folderSizes.set(folderIdStr, total);
        return total;
      };

      // Calculate sizes for folders
      folders.forEach(f => getFolderSize(f._id));

      // Build structured text display
      const buildTreeString = (parentId = null, indent = '') => {
        let result = '';
        const levelFolders = folders.filter(f => 
          parentId === null ? f.parent == null : f.parent && f.parent.toString() === parentId.toString()
        );
        const levelImages = images.filter(img => 
          parentId === null ? img.folder == null : img.folder && img.folder.toString() === parentId.toString()
        );

        levelFolders.forEach(f => {
          const sizeStr = formatSize(folderSizes.get(f._id.toString()) || 0);
          result += `${indent}📂 ${f.name} (Size: ${sizeStr})\n`;
          result += buildTreeString(f._id, indent + '  ');
        });

        levelImages.forEach(img => {
          const sizeStr = formatSize(img.size);
          result += `${indent}📄 ${img.name} (File, Size: ${sizeStr})\n`;
        });

        return result;
      };

      const treeStr = buildTreeString(null);
      const rootSizeStr = formatSize(images.reduce((sum, img) => sum + img.size, 0));
      
      let output = `Active User: ${user.name} (${user.email})\n`;
      output += `Root Drive Size: ${rootSizeStr}\n\n`;
      output += treeStr ? treeStr : '(Drive is empty)';

      return {
        content: [
          {
            type: 'text',
            text: output,
          },
        ],
      };
    }

    if (name === 'create_folder') {
      const folderName = args.name.trim();
      const parentFolderName = args.parentFolderName ? args.parentFolderName.trim() : null;

      let parentId = null;
      if (parentFolderName) {
        const parentFolder = await Folder.findOne({
          name: { $regex: new RegExp(`^${parentFolderName}$`, 'i') },
          user: user._id
        });
        if (!parentFolder) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: `Error: Parent folder "${parentFolderName}" not found for user ${user.email}.`,
              },
            ],
          };
        }
        parentId = parentFolder._id;
      }

      // Check if folder name already exists in this parent
      const existing = await Folder.findOne({
        name: folderName,
        parent: parentId,
        user: user._id
      });

      if (existing) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Error: Folder "${folderName}" already exists in this folder.`,
            },
          ],
        };
      }

      const folder = new Folder({
        name: folderName,
        parent: parentId,
        user: user._id
      });

      await folder.save();

      return {
        content: [
          {
            type: 'text',
            text: `Success: Folder "${folderName}" created successfully ${parentFolderName ? `inside "${parentFolderName}"` : 'in the Root folder'}.\nFolder ID: ${folder._id}`,
          },
        ],
      };
    }

    if (name === 'upload_image') {
      const imageName = args.name.trim();
      const rawPath = args.imagePath.trim();
      const folderName = args.folderName ? args.folderName.trim() : null;

      // Handle path quotes if passed by Claude Desktop
      const cleanPath = rawPath.replace(/^["']|["']$/g, '');

      if (!fs.existsSync(cleanPath)) {
        return {
          isError: true,
          content: [
            {
              type: 'text',
              text: `Error: Local image file not found at path "${cleanPath}". Please verify the path.`,
            },
          ],
        };
      }

      // Read file
      const fileBuffer = fs.readFileSync(cleanPath);
      const fileSize = fileBuffer.length;
      const fileMime = getMimeType(cleanPath);

      // Verify parent folder
      let folderId = null;
      if (folderName) {
        const parentFolder = await Folder.findOne({
          name: { $regex: new RegExp(`^${folderName}$`, 'i') },
          user: user._id
        });
        if (!parentFolder) {
          return {
            isError: true,
            content: [
              {
                type: 'text',
                text: `Error: Target folder "${folderName}" not found.`,
              },
            ],
          };
        }
        folderId = parentFolder._id;
      }

      const image = new Image({
        name: imageName,
        data: fileBuffer,
        contentType: fileMime,
        size: fileSize,
        folder: folderId,
        user: user._id
      });

      await image.save();

      return {
        content: [
          {
            type: 'text',
            text: `Success: Image "${imageName}" (${formatSize(fileSize)}) uploaded successfully from local path "${cleanPath}" to ${folderName ? `folder "${folderName}"` : 'the Root folder'}.`,
          },
        ],
      };
    }

    throw new Error(`Tool not found: ${name}`);
  } catch (error) {
    return {
      isError: true,
      content: [
        {
          type: 'text',
          text: `Error executing tool: ${error.message}`,
        },
      ],
    };
  }
});

// Run the server on stdin/stdout
async function run() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error('Dobby MCP server running on stdio transport.');
}

run().catch((error) => {
  console.error('Fatal error running MCP server:', error);
});
