import axios from 'axios';
import { FileMakerMCP, type FileMakerConfig } from './filemaker-mcp';

jest.mock('@modelcontextprotocol/sdk/server/index.js', () => ({
  Server: jest.fn().mockImplementation(() => ({
    setRequestHandler: jest.fn(),
    connect: jest.fn(),
  })),
}));

jest.mock('@modelcontextprotocol/sdk/server/stdio.js', () => ({
  StdioServerTransport: jest.fn(),
}));

jest.mock('@modelcontextprotocol/sdk/types.js', () => ({
  CallToolRequestSchema: Symbol('CallToolRequestSchema'),
  ListToolsRequestSchema: Symbol('ListToolsRequestSchema'),
}));

jest.mock('axios', () => ({
  __esModule: true,
  default: {
    create: jest.fn(),
  },
}));

const mockClient = {
  post: jest.fn(),
  patch: jest.fn(),
  delete: jest.fn(),
  get: jest.fn(),
  defaults: {
    headers: {},
  },
};

const config: FileMakerConfig = {
  host: 'https://filemaker.example.test',
  database: 'CRM',
  username: 'service-account',
  password: 'secret',
};

function createServer() {
  (axios.create as jest.Mock).mockReturnValue(mockClient);
  return new FileMakerMCP(config);
}

beforeEach(() => {
  jest.clearAllMocks();
  mockClient.defaults.headers = {};
});

it('creates a FileMaker client scoped to the configured database', () => {
  createServer();

  expect(axios.create).toHaveBeenCalledWith({
    baseURL: 'https://filemaker.example.test/fmi/data/v1/databases/CRM',
    headers: {
      'Content-Type': 'application/json',
    },
  });
});

it('finds records with query, limit, and offset mapped to FileMaker _find', async () => {
  const server = createServer();
  mockClient.post.mockResolvedValueOnce({
    data: {
      response: {
        data: [{ recordId: '1', fieldData: { Name: 'Max' } }],
      },
    },
  });

  const result = await server.findRecords({
    layout: 'Contacts',
    query: { Name: 'Max' },
    limit: 5,
    offset: 2,
  });

  expect(mockClient.post).toHaveBeenCalledWith('/layouts/Contacts/_find', {
    query: [{ Name: 'Max' }],
    limit: 5,
    offset: 2,
  });
  expect(result.content[0].text).toContain('"Name": "Max"');
});

it('creates records through the selected layout', async () => {
  const server = createServer();
  mockClient.post.mockResolvedValueOnce({
    data: {
      response: {
        recordId: '42',
      },
    },
  });

  const result = await server.createRecord({
    layout: 'Contacts',
    fieldData: { Name: 'Ada' },
  });

  expect(mockClient.post).toHaveBeenCalledWith('/layouts/Contacts/records', {
    fieldData: { Name: 'Ada' },
  });
  expect(result.content[0].text).toBe('Record created with ID: 42');
});

it('updates and deletes records by layout and record id', async () => {
  const server = createServer();
  mockClient.patch.mockResolvedValueOnce({});
  mockClient.delete.mockResolvedValueOnce({});

  await expect(
    server.updateRecord({
      layout: 'Contacts',
      recordId: '42',
      fieldData: { Name: 'Grace' },
    })
  ).resolves.toEqual({
    content: [{ type: 'text', text: 'Record 42 updated successfully.' }],
  });
  await expect(
    server.deleteRecord({ layout: 'Contacts', recordId: '42' })
  ).resolves.toEqual({
    content: [{ type: 'text', text: 'Record 42 deleted successfully.' }],
  });

  expect(mockClient.patch).toHaveBeenCalledWith('/layouts/Contacts/records/42', {
    fieldData: { Name: 'Grace' },
  });
  expect(mockClient.delete).toHaveBeenCalledWith('/layouts/Contacts/records/42');
});
