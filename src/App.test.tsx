import React from 'react';
import {fireEvent, render, screen, within} from '@testing-library/react';
import {MemoryRouter, Route, Routes} from 'react-router-dom';
import App from './App';
import {DemonstrationsPage} from './DemonstrationsPage';
import {WelcomePage} from './WelcomePage';
import {setLanguage} from './localization';
import {setLearningLevel} from './learning/levelPreference';

beforeEach(() => {setLanguage('en');});

test('renders the app shell around its nested route and navigates through the header', () => {
    setLearningLevel('university');
    render(<MemoryRouter initialEntries={['/bezeg-2.0']}>
        <Routes>
            <Route path="/bezeg-2.0" element={<App/>}>
                <Route index element={<WelcomePage/>}/>
                <Route path="demonstrations" element={<DemonstrationsPage/>}/>
            </Route>
        </Routes>
    </MemoryRouter>);

    const appHeader = document.querySelector<HTMLElement>('.app-header')!;
    expect(appHeader).toBeVisible();
    const home = within(appHeader).getByRole('link', {name: /Bezeg.*home/i});
    expect(home).toHaveAttribute('href', '/bezeg-2.0');
    expect(home).toHaveTextContent('UNI');
    expect(screen.getByRole('heading', {level: 1, name: 'Mathematics you can move.'})).toBeVisible();
    expect(screen.getByRole('region', {name: 'A selection of demonstrations'})).toBeVisible();

    fireEvent.click(screen.getByRole('link', {name: /All demonstrations/}));
    expect(screen.getByRole('heading', {level: 1, name: 'Demonstrations'})).toBeVisible();
    expect(screen.getByRole('region', {name: 'All demonstrations'})).toBeVisible();
    expect(screen.queryByRole('region', {name: 'A selection of demonstrations'})).not.toBeInTheDocument();

    fireEvent.click(home);
    expect(screen.getByRole('heading', {level: 1, name: 'Mathematics you can move.'})).toBeVisible();
    fireEvent.click(screen.getByRole('link', {name: 'Demonstrations'}));
    expect(screen.getByRole('heading', {level: 1, name: 'Demonstrations'})).toBeVisible();
});
