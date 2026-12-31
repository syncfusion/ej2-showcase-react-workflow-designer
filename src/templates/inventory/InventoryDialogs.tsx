import { useEffect, useState } from 'react';
import { ButtonComponent } from '@syncfusion/ej2-react-buttons';
import { NumericTextBoxComponent } from '@syncfusion/ej2-react-inputs';
import AppDialog from '../../components/Dialog/AppDialog';
import TextField from '../../components/Dialog/TextField';
import { backendJson } from '../../services/backend';
import { notify } from '../../services/feedback';
import { expectWebhook } from '../../hooks/useTemplateWebhook';

export interface Product { id: string; name: string; category: string; price: number; stock: number; icon: string; }

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const currency = (value: number): string =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);

/** Loads the inventory when a dialog opens. Closes the dialog (with a toast) when the API cannot be reached. */
function useInventory(onClose: () => void): Product[] | null {
  const [inventory, setInventory] = useState<Product[] | null>(null);
  useEffect(() => {
    let active = true;
    backendJson<Product[]>('/api/inventory')
      .then((list: Product[]) => { if (active) { setInventory(Array.isArray(list) ? list : []); } })
      .catch((e: Error) => { notify('error', 'Inventory API unavailable', e.message); if (active) { onClose(); } });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return inventory;
}

/**
 * Place Order: any positive whole quantity, including more than is in stock. The workflow decides whether the order
 * can be filled; nothing changes the inventory until its commit step runs.
 */
export const PlaceOrderDialog = ({ onClose }: { onClose: () => void }) => {
  const inventory = useInventory(onClose);
  const [name, setName] = useState('Jane Smith');
  const [email, setEmail] = useState('jane.smith@northwind.test');
  const [quantities, setQuantities] = useState<{ [id: string]: number | null }>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!inventory) {
    return null;
  }
  const valid = (q: number | null | undefined): boolean => q === null || q === undefined || (Number.isInteger(q) && q >= 0);
  const ids = Object.keys(quantities).filter((id: string) => (quantities[id] || 0) > 0);
  const total = inventory.reduce((sum: number, p: Product) => sum + (quantities[p.id] || 0) * p.price, 0);
  const canPlace = ids.length > 0 && Object.keys(quantities).every((id: string) => valid(quantities[id])) && !busy;

  const place = (): void => {
    if (!name.trim() || !EMAIL.test(email.trim())) { setError('Enter the customer name and a valid email address.'); return; }
    if (!ids.length) { setError('Choose a quantity of at least 1 for one product.'); return; }
    setBusy(true);
    const order = { customerName: name.trim(), customerEmail: email.trim(), items: ids.map((id: string) => ({ productId: id, quantity: quantities[id] as number })) };
    backendJson<{ orderId: string }>('/api/orders', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(order)
    }).then((result: { orderId: string }) => {
      expectWebhook({ orderId: result.orderId, customerName: order.customerName, customerEmail: order.customerEmail, items: order.items });
      notify('info', 'Order submitted', result.orderId + ' was sent to the workflow for validation.');
      onClose();
    }).catch((e: Error) => { setError(e.message); notify('error', 'Order not placed', e.message); setBusy(false); });
  };

  return (
    <AppDialog
      title="Place an order"
      width="860px"
      onClose={onClose}
      footer={<>
        <ButtonComponent content="Cancel" onClick={onClose} />
        <ButtonComponent content="Place order" isPrimary={true} disabled={!canPlace} onClick={place} />
      </>}
    >
      <div className="sc-form">
        <div className="sc-row">
          <TextField label="Customer name" value={name} onChange={setName} />
          <TextField label="Email address" value={email} onChange={setEmail} type="email" />
        </div>
        <div className="inv-grid">
          {inventory.map((p: Product) => (
            <article className="inv-product" key={p.id}>
              <div className="inv-product-icon" aria-hidden="true">{p.icon}</div>
              <div className="inv-product-category">{p.category}</div>
              <h3>{p.name}</h3>
              <div className="inv-product-price">{currency(p.price)}</div>
              {/* No maximum: an order larger than the stock is allowed, so the "insufficient stock" branch can be tested. */}
              <NumericTextBoxComponent
                min={0} value={0} step={1} decimals={0} validateDecimalOnType={true} format="n0" showSpinButton={true} width="130px"
                htmlAttributes={{ 'aria-label': 'Quantity of ' + p.name }}
                change={(e: { value: number | null }) => {
                  setQuantities((q) => ({ ...q, [p.id]: e.value }));
                  setError(valid(e.value) ? '' : 'Enter a whole number of 0 or more.');
                }}
              />
            </article>
          ))}
        </div>
        {error && <p className="sc-error" role="alert">{error}</p>}
        <div className="inv-footer"><span>Order total</span><strong className="inv-total">{currency(total)}</strong></div>
      </div>
    </AppDialog>
  );
};

/** View Inventory: the whole collection, read-only, with low and empty stock flagged. */
export const ViewInventoryDialog = ({ onClose }: { onClose: () => void }) => {
  const inventory = useInventory(onClose);
  if (!inventory) {
    return null;
  }
  const units = inventory.reduce((sum: number, p: Product) => sum + p.stock, 0);
  return (
    <AppDialog title="Inventory" width="760px" onClose={onClose} footer={<ButtonComponent content="Close" isPrimary={true} onClick={onClose} />}>
      <div className="sc-form">
        <p className="sc-note">{units} units across {inventory.length} products. Stock changes only when the workflow commits an order.</p>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col" className="num">Price</th><th scope="col" className="num">Available</th><th scope="col">Status</th></tr>
            </thead>
            <tbody>
              {inventory.map((p: Product) => {
                const level: [string, string] = p.stock <= 0 ? ['Out of stock', 'chip-err'] : p.stock < 4 ? ['Low', 'chip-warn'] : ['In stock', 'chip-ok'];
                return (
                  <tr key={p.id} className={p.stock <= 0 ? 'is-empty' : ''}>
                    <td><span className="inv-row-icon" aria-hidden="true">{p.icon}</span>{p.name}</td>
                    <td>{p.category}</td>
                    <td className="num">{currency(p.price)}</td>
                    <td className="num">{p.stock}</td>
                    <td><span className={'chip ' + level[1]}>{level[0]}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </AppDialog>
  );
};
